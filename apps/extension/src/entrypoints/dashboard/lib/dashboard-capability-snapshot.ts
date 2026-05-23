import {
  getPermissionStatusSummary,
  type PermissionStatusSummary,
} from "~/lib/platform/browser/permissions";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/domains/language/orchestrator";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import { resolveLanguageForTab } from "~/lib/platform/messaging/tab-language-runtime";
import { getLiveDashboardTargetTab } from "~/lib/platform/runtime/dashboard-target";
import { getTabSessionState } from "~/lib/platform/runtime/session-state";
import { createLogger } from "~/lib/support/shared/logger";
import type { DashboardCapabilitySnapshot } from "./dashboard-summary-types";

const logger = createLogger("dashboard-summary");

function createEmptyCapability(): SiteLanguageCapability {
  return {
    supportedLanguages: [],
    confidence: 0,
    switchMode: "unknown",
  };
}

function createNeutralPermissionSummary(): PermissionStatusSummary {
  return {
    hasStorage: true,
    hasActiveTab: true,
    hasTabs: true,
    hasScripting: true,
    hasHostAccess: true,
    missingPermissions: [],
    missingOrigins: [],
    injectable: false,
  };
}

function buildEmptyEntries(): ResolvedLanguageEntry[] {
  return resolveLanguageEntries(createEmptyCapability(), [...DEFAULT_FALLBACK_LANGUAGE_CODES]);
}

function isFreshCapability(lastCapabilityAt?: string): boolean {
  return Boolean(lastCapabilityAt && Date.now() - new Date(lastCapabilityAt).getTime() < 20_000);
}

export async function getCapabilitySnapshot(
  forceFresh = false,
): Promise<DashboardCapabilitySnapshot> {
  const liveTarget = await getLiveDashboardTargetTab();
  const targetTab = liveTarget?.stored ?? null;
  const liveUrl = liveTarget?.liveTab?.url ?? targetTab?.url;
  const liveTitle = liveTarget?.liveTab?.title ?? targetTab?.title;

  if (!targetTab) {
    return {
      targetTab: null,
      capability: null,
      entries: buildEmptyEntries(),
      emptyState: {
        title: "No page selected yet.",
        detail: "Open a webpage and click the extension icon to bind Dashboard to that page.",
      },
      permissionSummary: createNeutralPermissionSummary(),
      activeSession: null,
    };
  }

  if (!liveTarget?.liveTab) {
    return {
      targetTab,
      liveUrl,
      liveTitle,
      capability: null,
      entries: buildEmptyEntries(),
      emptyState: {
        title: "Previously selected page is unavailable.",
        detail: liveTarget?.blockedReason ?? "The stored dashboard target tab no longer exists.",
      },
      permissionSummary: createNeutralPermissionSummary(),
      activeSession: await getTabSessionState(targetTab.tabId),
    };
  }

  const permissionSummary = await getPermissionStatusSummary(liveUrl);

  if (!liveTarget.analyzable) {
    return {
      targetTab,
      liveUrl,
      liveTitle,
      capability: null,
      entries: buildEmptyEntries(),
      emptyState: {
        title: "This page cannot be analyzed.",
        detail: liveTarget.blockedReason ?? "The selected page uses a restricted protocol.",
      },
      permissionSummary,
      activeSession: await getTabSessionState(targetTab.tabId),
    };
  }

  let session = await getTabSessionState(targetTab.tabId);
  if (
    !forceFresh &&
    session?.lastCapability &&
    session.url === liveUrl &&
    isFreshCapability(session.lastCapabilityAt)
  ) {
    return {
      targetTab,
      liveUrl,
      liveTitle,
      capability: session.lastCapability,
      entries: resolveLanguageEntries(session.lastCapability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
      lastAnalyzedAt: session.lastCapabilityAt,
      emptyState: null,
      permissionSummary,
      activeSession: session,
    };
  }

  try {
    const resolved = await resolveLanguageForTab(
      {
        tabId: targetTab.tabId,
        url: liveUrl,
        title: liveTitle,
      },
      { forceFresh },
    );
    session = await getTabSessionState(targetTab.tabId);

    return {
      targetTab,
      liveUrl,
      liveTitle,
      capability: resolved.capability,
      entries: resolved.entries,
      lastAnalyzedAt: session?.lastCapabilityAt,
      emptyState: null,
      permissionSummary,
      activeSession: session,
    };
  } catch (error: unknown) {
    logger.warn("Failed to resolve dashboard target capability", {
      error,
      tabId: targetTab.tabId,
      url: liveUrl,
    });

    return {
      targetTab,
      liveUrl,
      liveTitle,
      capability: null,
      entries: buildEmptyEntries(),
      emptyState: {
        title: "Current page analysis is unavailable.",
        detail: "The content script could not return a capability snapshot for the selected page.",
      },
      errorNotice: {
        id: "analysis-unavailable",
        title: "Analysis refresh failed",
        detail: error instanceof Error ? error.message : "Unable to read the current page state.",
        tone: "accent",
        actions: ["retry-switch", "dismiss"],
      },
      permissionSummary,
      activeSession: session,
    };
  }
}
