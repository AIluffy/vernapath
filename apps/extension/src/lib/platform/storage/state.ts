import type {
  AiProviderId,
  AiProviderState,
  StoredWebLlmRuntimeState,
} from "~/lib/domains/ai/types";
import type { ProviderState } from "~/lib/domains/translation/providers/base";
import type { CachedSiteCapabilityEntry } from "~/lib/domains/language/capability-cache";
import type { SiteLanguageRecipe } from "~/lib/domains/language/recipe-types";
import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import type { CachedTranslationResultEntry } from "~/lib/domains/translation/cache";
import type { MetricsSnapshot } from "~/lib/support/shared/metrics";
import type { RuntimeLogEvent } from "~/lib/support/shared/logger";
import type { TabRuntimeSessionState } from "~/lib/platform/runtime/session-state";
import type { RuntimeModeState } from "~/lib/platform/runtime/mode-manager";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import {
  storageLocalGet,
  storageLocalRemove,
  storageLocalSet,
  updateExtensionStateViaProxy,
} from "~/lib/platform/storage/local";

export interface ProviderStateSnapshot {
  id: string;
  state: ProviderState;
}

export interface RecentProviderSummary {
  generatedAt: string;
  activeTabUrl?: string;
  nativeSupported: boolean;
  fallbackAvailable: boolean;
  providers: ProviderStateSnapshot[];
}

export interface DashboardTargetTabState {
  tabId: number;
  url?: string;
  title?: string;
  windowId?: number;
  capturedAt: string;
}

export interface ExtensionState {
  lightweightMode: boolean;
  recentProviderSummary?: RecentProviderSummary;
  dashboardTargetTab?: DashboardTargetTabState;
  dismissedDashboardNoticeIds?: string[];
  aiProviderStates?: Partial<Record<AiProviderId, AiProviderState>>;
  webllmRuntimeState?: StoredWebLlmRuntimeState;
  webllmCachedModels?: string[];
  wasmNmtRuntimeState?: StoredWasmNmtRuntimeState;
  runtimeModeState?: RuntimeModeState;
}

export const DEFAULT_EXTENSION_STATE: ExtensionState = {
  lightweightMode: true,
};

function normalizeStoredWebLlmRuntimeState(snapshot: unknown): StoredWebLlmRuntimeState | null {
  if (!snapshot || typeof snapshot !== "object") {
    return null;
  }

  const state = snapshot as Partial<StoredWebLlmRuntimeState>;
  if (
    typeof state.state !== "string" ||
    typeof state.model !== "string" ||
    typeof state.supported !== "boolean"
  ) {
    return null;
  }

  return {
    state: state.state,
    model: state.model,
    supported: state.supported,
    host: state.host === "offscreen" ? "offscreen" : "none",
    hostSessionId: typeof state.hostSessionId === "string" ? state.hostSessionId : undefined,
    hostCheckedAt: typeof state.hostCheckedAt === "string" ? state.hostCheckedAt : undefined,
    initializedAt: typeof state.initializedAt === "string" ? state.initializedAt : undefined,
    warmedUpAt: typeof state.warmedUpAt === "string" ? state.warmedUpAt : undefined,
    lastError: typeof state.lastError === "string" ? state.lastError : undefined,
    loadSource:
      state.loadSource === "cold-start" ||
      state.loadSource === "cache-reused" ||
      state.loadSource === "host-rebuild"
        ? state.loadSource
        : undefined,
    lastLoadDurationMs:
      typeof state.lastLoadDurationMs === "number" ? state.lastLoadDurationMs : undefined,
    transport: state.transport ?? "none",
    progress: typeof state.progress === "number" ? state.progress : undefined,
    progressLabel: typeof state.progressLabel === "string" ? state.progressLabel : undefined,
    progressElapsedMs:
      typeof state.progressElapsedMs === "number" ? state.progressElapsedMs : undefined,
    diagnostics:
      state.diagnostics && typeof state.diagnostics === "object" ? state.diagnostics : undefined,
    updatedAt: typeof state.updatedAt === "string" ? state.updatedAt : new Date().toISOString(),
  };
}

export async function getExtensionState(): Promise<ExtensionState> {
  const stored = await storageLocalGet<ExtensionState>(STORAGE_KEYS.state);

  return {
    ...DEFAULT_EXTENSION_STATE,
    ...(stored[STORAGE_KEYS.state] as Partial<ExtensionState> | undefined),
  };
}

function shouldProxySharedStateMutation(): boolean {
  const browserApi = (globalThis as typeof globalThis & { browser?: typeof browser }).browser;
  return (
    typeof document !== "undefined" &&
    (Boolean(browserApi?.runtime?.sendMessage) ||
      Boolean(
        (globalThis as typeof globalThis & { chrome?: { runtime?: { sendMessage?: unknown } } })
          .chrome?.runtime?.sendMessage,
      ))
  );
}

async function updateExtensionStateDirect(patch: Partial<ExtensionState>): Promise<ExtensionState> {
  const nextState = {
    ...(await getExtensionState()),
    ...patch,
  };

  await storageLocalSet({
    [STORAGE_KEYS.state]: nextState,
  });

  return nextState;
}

export async function updateExtensionState(
  patch: Partial<ExtensionState>,
): Promise<ExtensionState> {
  if (shouldProxySharedStateMutation()) {
    return updateExtensionStateViaProxy(patch);
  }

  return updateExtensionStateDirect(patch);
}

export async function setLightweightMode(lightweightMode: boolean): Promise<ExtensionState> {
  return updateExtensionState({ lightweightMode });
}

export async function storeRecentProviderSummary(
  recentProviderSummary: RecentProviderSummary,
): Promise<ExtensionState> {
  return updateExtensionState({ recentProviderSummary });
}

export async function getDashboardTargetTabState(): Promise<DashboardTargetTabState | null> {
  return (await getExtensionState()).dashboardTargetTab ?? null;
}

export async function setDashboardTargetTabState(
  dashboardTargetTab: DashboardTargetTabState | undefined,
): Promise<ExtensionState> {
  return updateExtensionState({ dashboardTargetTab });
}

const DASHBOARD_NOTICE_SCOPE_SEPARATOR = "::";

function normalizeDashboardNoticeScope(scope: string | undefined): string | null {
  const normalizedScope = scope?.trim();
  return normalizedScope ? normalizedScope : null;
}

function createDashboardNoticeDismissalKey(noticeId: string, scope: string): string | null {
  const normalizedScope = normalizeDashboardNoticeScope(scope);
  const normalizedNoticeId = noticeId.trim();

  if (!normalizedScope || !normalizedNoticeId) {
    return null;
  }

  return `${normalizedScope}${DASHBOARD_NOTICE_SCOPE_SEPARATOR}${normalizedNoticeId}`;
}

function parseDashboardNoticeDismissalKey(
  value: string,
): { scope: string; noticeId: string } | null {
  const separatorIndex = value.indexOf(DASHBOARD_NOTICE_SCOPE_SEPARATOR);
  if (separatorIndex <= 0) {
    return null;
  }

  const scope = value.slice(0, separatorIndex).trim();
  const noticeId = value.slice(separatorIndex + DASHBOARD_NOTICE_SCOPE_SEPARATOR.length).trim();

  if (!scope || !noticeId) {
    return null;
  }

  return {
    scope,
    noticeId,
  };
}

async function getStoredDismissedDashboardNoticeKeys(): Promise<string[]> {
  return [...((await getExtensionState()).dismissedDashboardNoticeIds ?? [])];
}

export async function getDismissedDashboardNoticeIds(scope: string): Promise<string[]> {
  const normalizedScope = normalizeDashboardNoticeScope(scope);
  if (!normalizedScope) {
    return [];
  }

  return (await getStoredDismissedDashboardNoticeKeys())
    .map((value) => parseDashboardNoticeDismissalKey(value))
    .filter((entry) => entry?.scope === normalizedScope)
    .map((entry) => entry!.noticeId);
}

export async function setDismissedDashboardNoticeIds(
  dismissedDashboardNoticeIds: string[],
): Promise<ExtensionState> {
  return updateExtensionState({
    dismissedDashboardNoticeIds: dismissedDashboardNoticeIds.filter(
      (value, index, collection) => Boolean(value) && collection.indexOf(value) === index,
    ),
  });
}

export async function dismissDashboardNotice(
  noticeId: string,
  scope: string,
): Promise<ExtensionState> {
  const dismissalKey = createDashboardNoticeDismissalKey(noticeId, scope);
  if (!dismissalKey) {
    return getExtensionState();
  }

  const dismissed = await getStoredDismissedDashboardNoticeKeys();

  if (dismissed.includes(dismissalKey)) {
    return getExtensionState();
  }

  return setDismissedDashboardNoticeIds([...dismissed, dismissalKey]);
}

export async function restoreDashboardNotice(
  noticeId: string,
  scope: string,
): Promise<ExtensionState> {
  const dismissalKey = createDashboardNoticeDismissalKey(noticeId, scope);
  if (!dismissalKey) {
    return getExtensionState();
  }

  const dismissed = await getStoredDismissedDashboardNoticeKeys();

  return setDismissedDashboardNoticeIds(dismissed.filter((value) => value !== dismissalKey));
}

export async function pruneDismissedDashboardNotices(
  scope: string,
  activeNoticeIds: string[],
): Promise<ExtensionState> {
  const normalizedScope = normalizeDashboardNoticeScope(scope);
  if (!normalizedScope) {
    return getExtensionState();
  }

  const activeNoticeIdSet = new Set(activeNoticeIds);
  const dismissed = await getStoredDismissedDashboardNoticeKeys();
  const nextDismissed = dismissed.filter((value) => {
    const parsed = parseDashboardNoticeDismissalKey(value);

    if (!parsed) {
      return false;
    }

    if (parsed.scope !== normalizedScope) {
      return true;
    }

    return activeNoticeIdSet.has(parsed.noticeId);
  });

  if (
    nextDismissed.length === dismissed.length &&
    nextDismissed.every((value, index) => value === dismissed[index])
  ) {
    return getExtensionState();
  }

  return setDismissedDashboardNoticeIds(nextDismissed);
}

export async function getStoredCapabilityCache(): Promise<
  Record<string, CachedSiteCapabilityEntry>
> {
  const stored = await storageLocalGet<Record<string, CachedSiteCapabilityEntry>>(
    STORAGE_KEYS.capabilityCache,
  );
  return (
    (stored[STORAGE_KEYS.capabilityCache] as
      | Record<string, CachedSiteCapabilityEntry>
      | undefined) ?? {}
  );
}

export async function setStoredCapabilityCache(
  capabilityCache: Record<string, CachedSiteCapabilityEntry>,
): Promise<void> {
  await storageLocalSet({
    [STORAGE_KEYS.capabilityCache]: capabilityCache,
  });
}

export async function getStoredRecipeCache(): Promise<Record<string, SiteLanguageRecipe>> {
  const stored = await storageLocalGet<Record<string, SiteLanguageRecipe>>(
    STORAGE_KEYS.recipeCache,
  );
  return (stored[STORAGE_KEYS.recipeCache] as Record<string, SiteLanguageRecipe> | undefined) ?? {};
}

export async function setStoredRecipeCache(
  recipeCache: Record<string, SiteLanguageRecipe>,
): Promise<void> {
  await storageLocalSet({
    [STORAGE_KEYS.recipeCache]: recipeCache,
  });
}

export async function getStoredWebLlmRuntimeState(): Promise<StoredWebLlmRuntimeState | null> {
  return normalizeStoredWebLlmRuntimeState((await getExtensionState()).webllmRuntimeState);
}

export async function setStoredWebLlmRuntimeState(
  webllmRuntimeState: StoredWebLlmRuntimeState,
): Promise<ExtensionState> {
  return updateExtensionState({
    webllmRuntimeState: normalizeStoredWebLlmRuntimeState(webllmRuntimeState) ?? webllmRuntimeState,
  });
}

export async function getStoredWebLlmCachedModels(): Promise<string[]> {
  return (await getExtensionState()).webllmCachedModels ?? [];
}

export async function addWebLlmCachedModel(modelId: string): Promise<ExtensionState> {
  const state = await getExtensionState();
  const cached = new Set(state.webllmCachedModels ?? []);
  cached.add(modelId);
  return updateExtensionState({ webllmCachedModels: [...cached] });
}

export async function removeWebLlmCachedModel(modelId: string): Promise<ExtensionState> {
  const state = await getExtensionState();
  const cached = state.webllmCachedModels ?? [];
  return updateExtensionState({ webllmCachedModels: cached.filter((m) => m !== modelId) });
}

export async function getStoredWasmNmtRuntimeState(): Promise<StoredWasmNmtRuntimeState | null> {
  return (await getExtensionState()).wasmNmtRuntimeState ?? null;
}

export async function setStoredWasmNmtRuntimeState(
  wasmNmtRuntimeState: StoredWasmNmtRuntimeState,
): Promise<ExtensionState> {
  return updateExtensionState({ wasmNmtRuntimeState });
}

export async function getStoredTranslationCache(): Promise<
  Record<string, CachedTranslationResultEntry>
> {
  const stored = await storageLocalGet<Record<string, CachedTranslationResultEntry>>(
    STORAGE_KEYS.translationCache,
  );
  return (
    (stored[STORAGE_KEYS.translationCache] as
      | Record<string, CachedTranslationResultEntry>
      | undefined) ?? {}
  );
}

export async function setStoredTranslationCache(
  translationCache: Record<string, CachedTranslationResultEntry>,
): Promise<void> {
  await storageLocalSet({
    [STORAGE_KEYS.translationCache]: translationCache,
  });
}

export async function getStoredMetrics(): Promise<MetricsSnapshot | null> {
  const stored = await storageLocalGet<MetricsSnapshot>(STORAGE_KEYS.metrics);
  return (stored[STORAGE_KEYS.metrics] as MetricsSnapshot | undefined) ?? null;
}

export async function setStoredMetrics(metrics: MetricsSnapshot): Promise<void> {
  await storageLocalSet({
    [STORAGE_KEYS.metrics]: metrics,
  });
}

export async function getStoredRecentLogs(): Promise<RuntimeLogEvent[]> {
  const stored = await storageLocalGet<RuntimeLogEvent[]>(STORAGE_KEYS.logs);
  return (stored[STORAGE_KEYS.logs] as RuntimeLogEvent[] | undefined) ?? [];
}

export async function setStoredRecentLogs(logs: RuntimeLogEvent[]): Promise<void> {
  await storageLocalSet({
    [STORAGE_KEYS.logs]: logs,
  });
}

export async function getStoredTabSessionStates(): Promise<Record<string, TabRuntimeSessionState>> {
  const stored = await storageLocalGet<Record<string, TabRuntimeSessionState>>(
    STORAGE_KEYS.tabSessionState,
  );
  return (
    (stored[STORAGE_KEYS.tabSessionState] as Record<string, TabRuntimeSessionState> | undefined) ??
    {}
  );
}

export async function setStoredTabSessionStates(
  sessions: Record<string, TabRuntimeSessionState>,
): Promise<void> {
  await storageLocalSet({
    [STORAGE_KEYS.tabSessionState]: sessions,
  });
}

export async function clearStoredTabSessionStates(): Promise<void> {
  await storageLocalRemove(STORAGE_KEYS.tabSessionState);
}

export async function clearStoredProviderStates(): Promise<ExtensionState> {
  return updateExtensionState({
    aiProviderStates: undefined,
    webllmRuntimeState: undefined,
    wasmNmtRuntimeState: undefined,
    runtimeModeState: undefined,
  });
}
