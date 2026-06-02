import { getActiveTab } from "~/lib/platform/browser/tabs";
import { isDashboardPageUrl } from "~/lib/platform/browser/dashboard-page";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/domains/language/orchestrator";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import type { LanguageResolvePayload } from "~/lib/platform/messaging/protocol";
import { sendTabMessage } from "~/lib/platform/messaging/rpc";
import { getLiveDashboardTargetTab } from "~/lib/platform/runtime/dashboard-target";
import {
  getTabSessionState,
  updateTabSessionState,
  type TabRuntimeSessionState,
} from "~/lib/platform/runtime/session-state";
import { getTranslatedFallbackCapability } from "~/lib/platform/runtime/fallback-session";
import { createLogger } from "~/lib/support/shared/logger";

const logger = createLogger("runtime-tab-context");

export interface RuntimeTabCapabilityState {
  activeTabId?: number;
  capability: SiteLanguageCapability | null;
  entries: ResolvedLanguageEntry[];
  currentTabTitle?: string;
  currentTabUrl?: string;
  sessionState?: TabRuntimeSessionState | null;
}

interface RuntimeTabContext {
  tabId?: number;
  sessionState?: TabRuntimeSessionState | null;
  title?: string;
  url?: string;
  analyzable: boolean;
}

function createEmptyCapability(): SiteLanguageCapability {
  return {
    supportedLanguages: [],
    switchMode: "unknown",
    confidence: 0,
  };
}

async function resolveCurrentRuntimeTabContext(): Promise<RuntimeTabContext> {
  const activeTab = await getActiveTab();

  if (activeTab?.id && activeTab.url && !isDashboardPageUrl(activeTab.url)) {
    return {
      tabId: activeTab.id,
      sessionState: await getTabSessionState(activeTab.id),
      title: activeTab.title,
      url: activeTab.url,
      analyzable: /^(https?:|file:)/.test(activeTab.url),
    };
  }

  const liveTarget = await getLiveDashboardTargetTab();
  if (liveTarget?.stored.tabId != null) {
    return {
      tabId: liveTarget.stored.tabId,
      sessionState: await getTabSessionState(liveTarget.stored.tabId),
      title: liveTarget.liveTab?.title ?? liveTarget.stored.title,
      url: liveTarget.liveTab?.url ?? liveTarget.stored.url,
      analyzable: liveTarget.analyzable,
    };
  }

  return {
    tabId: activeTab?.id,
    sessionState: activeTab?.id != null ? await getTabSessionState(activeTab.id) : null,
    title: activeTab?.title,
    url: activeTab?.url,
    analyzable: Boolean(activeTab?.url && /^(https?:|file:)/.test(activeTab.url)),
  };
}

export async function resolveCapabilityFromActiveTab(): Promise<RuntimeTabCapabilityState> {
  const runtimeTab = await resolveCurrentRuntimeTabContext();
  if (!runtimeTab.tabId || !runtimeTab.url) {
    const emptyCapability = createEmptyCapability();
    return {
      capability: null,
      entries: resolveLanguageEntries(emptyCapability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
    };
  }

  const sessionState = runtimeTab.sessionState;
  const translatedFallbackCapability = getTranslatedFallbackCapability(
    sessionState,
    runtimeTab.url,
  );
  if (translatedFallbackCapability) {
    return {
      activeTabId: runtimeTab.tabId,
      capability: translatedFallbackCapability,
      entries: resolveLanguageEntries(translatedFallbackCapability, [
        ...DEFAULT_FALLBACK_LANGUAGE_CODES,
      ]),
      currentTabTitle: runtimeTab.title,
      currentTabUrl: runtimeTab.url,
      sessionState,
    };
  }

  if (!runtimeTab.analyzable) {
    const emptyCapability = createEmptyCapability();
    return {
      activeTabId: runtimeTab.tabId,
      capability: null,
      entries: resolveLanguageEntries(emptyCapability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
      currentTabTitle: runtimeTab.title,
      currentTabUrl: runtimeTab.url,
      sessionState,
    };
  }

  if (
    sessionState?.url === runtimeTab.url &&
    sessionState.lastCapability &&
    sessionState.lastCapabilityAt &&
    Date.now() - new Date(sessionState.lastCapabilityAt).getTime() < 20_000
  ) {
    logger.debug("Using tab session capability snapshot", {
      tabId: runtimeTab.tabId,
      url: runtimeTab.url,
    });
    return {
      activeTabId: runtimeTab.tabId,
      capability: sessionState.lastCapability,
      entries: resolveLanguageEntries(sessionState.lastCapability, [
        ...DEFAULT_FALLBACK_LANGUAGE_CODES,
      ]),
      currentTabTitle: runtimeTab.title,
      currentTabUrl: runtimeTab.url,
      sessionState,
    };
  }

  try {
    const response = await sendTabMessage(runtimeTab.tabId, {
      type: "language.resolve.local",
      payload: {
        tabId: runtimeTab.tabId,
      },
    });

    if (!response.ok) {
      throw new Error(response.error);
    }

    const data = response.data as LanguageResolvePayload;
    await updateTabSessionState(runtimeTab.tabId, {
      url: runtimeTab.url,
      title: runtimeTab.title,
      lastCapability: data.capability,
      lastCapabilityAt: new Date().toISOString(),
    });

    return {
      activeTabId: runtimeTab.tabId,
      capability: data.capability,
      entries: data.entries,
      currentTabTitle: runtimeTab.title,
      currentTabUrl: runtimeTab.url,
      sessionState: await getTabSessionState(runtimeTab.tabId),
    };
  } catch (error: unknown) {
    logger.warn("Failed to resolve capability in active tab", {
      error: error instanceof Error ? error.message : String(error),
      tabId: runtimeTab.tabId,
    });
    const emptyCapability = createEmptyCapability();
    return {
      activeTabId: runtimeTab.tabId,
      capability: null,
      entries: resolveLanguageEntries(emptyCapability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
      currentTabTitle: runtimeTab.title,
      currentTabUrl: runtimeTab.url,
      sessionState,
    };
  }
}
