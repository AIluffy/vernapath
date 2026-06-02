import type {
  SiteLanguageCapability,
  SwitchStatus,
  LanguageUiStatus,
} from "~/lib/domains/language/types";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import type { LatestRouteTrace } from "~/lib/domains/translation/types";
import { clearTabSessionViaProxy, updateTabSessionViaProxy } from "~/lib/platform/storage/local";
import { getStoredTabSessionStates, setStoredTabSessionStates } from "~/lib/platform/storage/state";

export interface TabRuntimeSessionState {
  tabId: number;
  url?: string;
  title?: string;
  lastCapability?: SiteLanguageCapability;
  lastCapabilityAt?: string;
  preFallbackCapability?: SiteLanguageCapability;
  preFallbackCapabilityAt?: string;
  lastSwitchStatus?: SwitchStatus;
  lastSwitchTarget?: string;
  lastSwitchAt?: string;
  fallbackTranslationTarget?: string;
  fallbackTranslationSourceLanguage?: string;
  activeProvider?: TranslationProviderId;
  providerSelectionReason?: string;
  latestRouteTrace?: LatestRouteTrace;
  uiStatus?: LanguageUiStatus;
  fallbackTranslationState?: "idle" | "translated" | "restoring";
  lastUpdatedAt: string;
  lastError?: {
    code: string;
    message: string;
    sourceModule: string;
  };
}

const MAX_TAB_SESSIONS = 30;
const tabSessions = new Map<number, TabRuntimeSessionState>();

type RuntimeMessagingGlobal = typeof globalThis & {
  browser?: Pick<typeof browser, "runtime">;
  chrome?: {
    runtime?: {
      sendMessage?: unknown;
    };
  };
};

function getRuntimeMessagingGlobal(): RuntimeMessagingGlobal {
  return globalThis as RuntimeMessagingGlobal;
}

function hasRuntimeSendMessage(): boolean {
  const runtimeGlobal = getRuntimeMessagingGlobal();
  return Boolean(
    runtimeGlobal.browser?.runtime?.sendMessage || runtimeGlobal.chrome?.runtime?.sendMessage,
  );
}

function shouldProxySharedStateMutation(): boolean {
  return typeof document !== "undefined" && hasRuntimeSendMessage();
}

function sortSessionsByRecency(sessions: TabRuntimeSessionState[]): TabRuntimeSessionState[] {
  return [...sessions].sort((left, right) => right.lastUpdatedAt.localeCompare(left.lastUpdatedAt));
}

function pruneSessions(
  sessions: Record<string, TabRuntimeSessionState>,
): Record<string, TabRuntimeSessionState> {
  const sorted = sortSessionsByRecency(Object.values(sessions)).slice(0, MAX_TAB_SESSIONS);

  return Object.fromEntries(sorted.map((session) => [String(session.tabId), session]));
}

async function persistSessions(): Promise<void> {
  const snapshot = Object.fromEntries(
    Array.from(tabSessions.values()).map((session) => [String(session.tabId), session]),
  );

  await setStoredTabSessionStates(pruneSessions(snapshot));
}

export async function hydrateTabSessionState(tabId?: number): Promise<void> {
  const stored = await getStoredTabSessionStates();

  for (const session of Object.values(stored)) {
    tabSessions.set(session.tabId, session);
  }

  if (typeof tabId === "number" && !tabSessions.has(tabId)) {
    const session = stored[String(tabId)];
    if (session) {
      tabSessions.set(tabId, session);
    }
  }
}

export async function getTabSessionState(tabId: number): Promise<TabRuntimeSessionState | null> {
  if (!tabSessions.has(tabId)) {
    await hydrateTabSessionState(tabId);
  }

  return tabSessions.get(tabId) ?? null;
}

export async function findTabSessionStateByUrl(
  url: string,
): Promise<TabRuntimeSessionState | null> {
  if (tabSessions.size === 0) {
    await hydrateTabSessionState();
  }

  const matched = Array.from(tabSessions.values()).find((session) => session.url === url);

  return matched ?? null;
}

export async function listTabSessionStates(): Promise<TabRuntimeSessionState[]> {
  if (tabSessions.size === 0) {
    await hydrateTabSessionState();
  }

  return sortSessionsByRecency(Array.from(tabSessions.values()));
}

async function updateTabSessionStateDirect(
  tabId: number,
  patch: Partial<TabRuntimeSessionState>,
): Promise<TabRuntimeSessionState> {
  const previous = await getTabSessionState(tabId);
  const nextState: TabRuntimeSessionState = {
    ...(previous ?? { lastUpdatedAt: new Date(0).toISOString() }),
    tabId,
    ...patch,
    lastUpdatedAt: new Date().toISOString(),
  };

  tabSessions.set(tabId, nextState);
  await persistSessions();
  return nextState;
}

export async function updateTabSessionState(
  tabId: number,
  patch: Partial<TabRuntimeSessionState>,
): Promise<TabRuntimeSessionState> {
  if (shouldProxySharedStateMutation()) {
    return updateTabSessionViaProxy(tabId, patch);
  }

  return updateTabSessionStateDirect(tabId, patch);
}

async function clearTabSessionStateDirect(tabId: number): Promise<void> {
  tabSessions.delete(tabId);
  await persistSessions();
}

export async function clearTabSessionState(tabId: number): Promise<void> {
  if (shouldProxySharedStateMutation()) {
    await clearTabSessionViaProxy(tabId);
    tabSessions.delete(tabId);
    return;
  }

  await clearTabSessionStateDirect(tabId);
}
