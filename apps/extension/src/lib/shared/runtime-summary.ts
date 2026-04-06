import { getActiveTab } from "~/lib/browser/tabs";
import type { StoredWebLlmRuntimeState } from "~/lib/ai/types";
import {
  getPermissionStatusSummary,
  type PermissionStatusSummary,
} from "~/lib/browser/permissions";
import { isDashboardPageUrl } from "~/lib/browser/dashboard-page";
import { getBrowserTargetCapabilities, type BrowserTargetCapabilities } from "~/lib/browser/target";
import { getCapabilityCacheSnapshot } from "~/lib/language/capability-cache";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/language/orchestrator";
import { getRecipeCacheSnapshot } from "~/lib/language/recipe-cache";
import { getLocaleLabel } from "~/lib/language/normalization/locale-matcher";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/language/types";
import type { LanguageResolvePayload } from "~/lib/messaging/protocol";
import { requestOffscreenTask, sendTabMessage } from "~/lib/messaging/rpc";
import {
  listTabSessionStates,
  getTabSessionState,
  updateTabSessionState,
  type TabRuntimeSessionState,
} from "~/lib/runtime/session-state";
import { getLiveDashboardTargetTab } from "~/lib/runtime/dashboard-target";
import {
  clearRuntimeModeOverride,
  resetRuntimeModeState,
  resolveRuntimeMode,
  setRuntimeMode,
  type RuntimeMode,
} from "~/lib/runtime/mode-manager";
import {
  resetAllSettings,
  resetCaches,
  resetCapabilityCache,
  resetProviderStates,
  resetRecipeCacheOnly,
  resetTranslationCacheOnly,
} from "~/lib/runtime/reset-manager";
import { createLogger, getRecentLogEvents, type RuntimeLogEvent } from "~/lib/shared/logger";
import { getTranslationCacheSnapshot } from "~/lib/translation/cache";
import { buildProviderSummaries, type ProviderSummary } from "~/lib/shared/provider-summary";
import {
  getRegisteredTranslationProviders,
  type TranslationProviderId,
} from "~/lib/translation/providers/base";
import {
  getSettings,
  setAllowRecipeAutoPromote,
  setCacheEnabled,
  setDebug,
  setDefaultTargetLanguage,
  setDiagnosticsEnabled,
  setLlmRecipeAssistEnabled,
  setMaxCacheEntries,
  setMaxRecentLogs,
  setMinConfidenceForSkippingLlm,
  setNativeFirst,
  setOllamaBaseUrl,
  setPerformanceTracingEnabled,
  setPreferredFallbackProvider,
  setPreferredWebllmModel,
  setPreferOfflineFallback,
  setPreferOllama,
  setProviderPriorityOrder,
  setRecipeCacheEnabled,
  setRecipeCacheTtlHours,
  setStartupMode,
  setTranslationCacheEnabled,
  setWasmNmtAutoInitialize,
  setWasmNmtEnabled,
  setWebllmAutoWarmup,
  setWebllmEnabled,
  type StartupMode,
} from "~/lib/storage/settings";
import {
  getExtensionState,
  getStoredWebLlmRuntimeState,
  setLightweightMode,
  storeRecentProviderSummary,
  type RecentProviderSummary,
} from "~/lib/storage/state";
import { filterRuntimeProviderIds } from "~/lib/runtime/feature-flags";
import { getMetricsSnapshot, type MetricsSnapshot } from "~/lib/shared/metrics";
import { RELEASE_CHECKLIST, type ReleaseChecklistItem } from "~/lib/shared/release-checklist";
import type { LatestRouteTrace } from "~/lib/translation/types";
import { summarizeLatestRouteTrace } from "~/lib/translation/route-trace";

const logger = createLogger("runtime-summary");

export type { ProviderId, ProviderSummary } from "~/lib/shared/provider-summary";

export interface RuntimeSummary {
  generatedAt: string;
  currentTabTitle?: string;
  currentTabUrl?: string;
  capability: SiteLanguageCapability | null;
  entries: ResolvedLanguageEntry[];
  nativeSupported: boolean;
  lightweightMode: boolean;
  fallbackAvailable: boolean;
  defaultTargetLanguage: string;
  nativeFirst: boolean;
  debug: boolean;
  preferredFallbackProvider: TranslationProviderId;
  preferOllama: boolean;
  preferOfflineFallback: boolean;
  ollamaBaseUrl: string;
  recipeCacheEnabled: boolean;
  recipeCacheTtlHours: number;
  llmRecipeAssistEnabled: boolean;
  minConfidenceForSkippingLlm: number;
  allowRecipeAutoPromote: boolean;
  wasmNmtEnabled: boolean;
  wasmNmtAutoInitialize: boolean;
  webllmEnabled: boolean;
  webllmAutoWarmup: boolean;
  preferredWebllmModel: string;
  startupMode: StartupMode;
  currentMode: "lite" | "enhanced";
  runtimeMode: RuntimeMode;
  providerPriorityOrder: TranslationProviderId[];
  currentLanguagePair: {
    source?: string;
    target: string;
  };
  currentCapabilitySource: SiteLanguageCapability["capabilitySource"];
  recipeMatched: boolean;
  lastRecipeVerification: SiteLanguageCapability["lastRecipeVerification"];
  diagnosticsEnabled: boolean;
  performanceTracingEnabled: boolean;
  cacheEnabled: boolean;
  translationCacheEnabled: boolean;
  maxRecentLogs: number;
  maxCacheEntries: number;
  browserTarget: BrowserTargetCapabilities;
  permissionSummary: PermissionStatusSummary;
  currentPageSummary: {
    url?: string;
    pageLanguage?: string;
    capabilitySource?: SiteLanguageCapability["capabilitySource"];
    switchMode?: SiteLanguageCapability["switchMode"];
    activeProvider?: TabRuntimeSessionState["activeProvider"];
    providerSelectionReason?: string;
    latestRouteTrace?: LatestRouteTrace;
    uiStatus?: TabRuntimeSessionState["uiStatus"];
  };
  cacheSummary: {
    capability: { hits: number; misses: number; entries: number };
    recipe: { hits: number; misses: number; entries: number };
    translation: { hits: number; misses: number; entries: number };
  };
  metrics: MetricsSnapshot;
  recentLogs: RuntimeLogEvent[];
  lastProviderSelection?: MetricsSnapshot["recentProviderSelections"][number];
  latestRouteTrace?: LatestRouteTrace;
  activeTabSession?: TabRuntimeSessionState | null;
  recentTabSessions: TabRuntimeSessionState[];
  releaseChecklist: ReleaseChecklistItem[];
  verificationHighlights: string[];
  providers: ProviderSummary[];
  webllmRuntimeState: StoredWebLlmRuntimeState | null;
  webllmRuntimeNote: string | null;
  webllmDiagnostics: {
    model?: string;
    state?: StoredWebLlmRuntimeState["state"];
    host?: StoredWebLlmRuntimeState["host"];
    transport?: StoredWebLlmRuntimeState["transport"];
    loadSource?: StoredWebLlmRuntimeState["loadSource"];
    hostCheckedAt?: string;
    initializedAt?: string;
    warmedUpAt?: string;
    lastError?: string;
    gpuVendor?: string;
    maxStorageBufferBindingSize?: number;
    browserConstraintNote: string;
  } | null;
  recentProviderSummary?: RecentProviderSummary;
}

export const TARGET_LANGUAGE_OPTIONS = [...DEFAULT_FALLBACK_LANGUAGE_CODES].map((code) => ({
  code,
  label: getLocaleLabel(code),
}));

export const FALLBACK_PROVIDER_OPTIONS: Array<{
  value: TranslationProviderId;
  label: string;
}> = getRegisteredTranslationProviders()
  .filter((provider) => filterRuntimeProviderIds([provider.id]).length > 0)
  .map((provider) => ({
    value: provider.id,
    label: provider.meta.label,
  }));

export const PROVIDER_PRIORITY_OPTIONS = FALLBACK_PROVIDER_OPTIONS.map((option) => option.value);

function createEmptyCapability(): SiteLanguageCapability {
  return {
    supportedLanguages: [],
    switchMode: "unknown",
    confidence: 0,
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

async function resolveCurrentRuntimeTabContext(): Promise<{
  tabId?: number;
  sessionState?: TabRuntimeSessionState | null;
  title?: string;
  url?: string;
  analyzable: boolean;
}> {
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

async function resolveCapabilityFromActiveTab(): Promise<{
  activeTabId?: number;
  capability: SiteLanguageCapability | null;
  entries: ResolvedLanguageEntry[];
  currentTabTitle?: string;
  currentTabUrl?: string;
  sessionState?: TabRuntimeSessionState | null;
}> {
  const runtimeTab = await resolveCurrentRuntimeTabContext();
  if (!runtimeTab.tabId || !runtimeTab.url) {
    const emptyCapability = createEmptyCapability();
    return {
      capability: null,
      entries: resolveLanguageEntries(emptyCapability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
    };
  }

  const sessionState = runtimeTab.sessionState;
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

function getCounter(metrics: MetricsSnapshot, counterName: string): number {
  return metrics.counters[counterName] ?? 0;
}

async function refreshRuntimeSummaryAfter(action: () => Promise<void>): Promise<RuntimeSummary> {
  await action();
  return getRuntimeSummary();
}

async function refreshRuntimeSummaryAfterProviderTask(
  task: "provider.initialize",
  providerId: TranslationProviderId,
): Promise<RuntimeSummary>;
async function refreshRuntimeSummaryAfterProviderTask(
  task: "provider.warmup",
  providerId: TranslationProviderId,
): Promise<RuntimeSummary>;
async function refreshRuntimeSummaryAfterProviderTask(
  task: "provider.initialize" | "provider.warmup",
  providerId: TranslationProviderId,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    if (task === "provider.warmup") {
      await requestOffscreenTask({ task, providerId });
      return;
    }

    await requestOffscreenTask({ task, providerId });
  });
}

function getWebLlmRuntimeNote(runtimeState: StoredWebLlmRuntimeState | null): string | null {
  if (!runtimeState) {
    return null;
  }

  const sourceNote =
    runtimeState.loadSource === "cold-start"
      ? "First model load expected."
      : runtimeState.loadSource === "cache-reused"
        ? "Cached model assets are reusable."
        : runtimeState.loadSource === "host-rebuild"
          ? "Offscreen host was rebuilt and needs model reattachment."
          : undefined;
  const hostNote =
    runtimeState.host === "offscreen"
      ? runtimeState.hostCheckedAt
        ? `Hosted in offscreen; last checked ${runtimeState.hostCheckedAt}.`
        : "Hosted in offscreen."
      : runtimeState.hostCheckedAt
        ? `No live host confirmed; last known check ${runtimeState.hostCheckedAt}.`
        : undefined;

  return [sourceNote, hostNote].filter(Boolean).join(" ") || null;
}

function getWebLlmDiagnostics(
  runtimeState: StoredWebLlmRuntimeState | null,
  browserTarget: BrowserTargetCapabilities,
): RuntimeSummary["webllmDiagnostics"] {
  if (!runtimeState) {
    return {
      browserConstraintNote: browserTarget.webllmConstraintNote,
    };
  }

  return {
    model: runtimeState.model,
    state: runtimeState.state,
    host: runtimeState.host,
    transport: runtimeState.transport,
    loadSource: runtimeState.loadSource,
    hostCheckedAt: runtimeState.hostCheckedAt,
    initializedAt: runtimeState.initializedAt,
    warmedUpAt: runtimeState.warmedUpAt,
    lastError: runtimeState.lastError,
    gpuVendor: runtimeState.diagnostics?.gpuVendor,
    maxStorageBufferBindingSize: runtimeState.diagnostics?.maxStorageBufferBindingSize,
    browserConstraintNote: browserTarget.webllmConstraintNote,
  };
}

function getVerificationHighlights(
  runtimeState: StoredWebLlmRuntimeState | null,
  currentPageSummary: RuntimeSummary["currentPageSummary"],
): string[] {
  const highlights = [
    currentPageSummary.latestRouteTrace
      ? `Latest provider trace: ${summarizeLatestRouteTrace(currentPageSummary.latestRouteTrace)}`
      : currentPageSummary.providerSelectionReason
        ? `Latest provider decision: ${currentPageSummary.providerSelectionReason}`
        : "Latest provider decision is not available yet for the current tab.",
    runtimeState?.state === "unsupported"
      ? "WebLLM is currently unsupported in this environment; release verification should confirm the UI does not imply ready."
      : runtimeState?.state === "error"
        ? "WebLLM is currently degraded; release verification should confirm retry and recovery paths stay truthful."
        : runtimeState?.loadSource === "host-rebuild"
          ? "WebLLM was restored after a host rebuild; release verification should confirm ready only returns after a live host check."
          : "Release verification should still confirm WebLLM init, warmup, and downgrade traces against a real runtime.",
  ];

  return highlights;
}

export async function getRuntimeSummary(): Promise<RuntimeSummary> {
  const settings = await getSettings();
  const [
    extensionState,
    activeTabState,
    metrics,
    recentSessions,
    runtimeModeState,
    webllmRuntimeState,
  ] = await Promise.all([
    getExtensionState(),
    resolveCapabilityFromActiveTab(),
    getMetricsSnapshot(),
    listTabSessionStates(),
    resolveRuntimeMode(settings),
    getStoredWebLlmRuntimeState(),
  ]);

  const requestedMode =
    extensionState.lightweightMode || settings.startupMode === "lite" ? "lite" : "enhanced";
  const browserTarget = getBrowserTargetCapabilities();
  const permissionSummary =
    activeTabState.currentTabUrl && !isDashboardPageUrl(activeTabState.currentTabUrl)
      ? await getPermissionStatusSummary(activeTabState.currentTabUrl)
      : createNeutralPermissionSummary();
  const providers = await buildProviderSummaries(
    activeTabState.capability,
    settings,
    requestedMode,
    browserTarget,
    permissionSummary,
  );
  const enhancedProviderReady = providers.some(
    (provider) =>
      (provider.id === "ollama" || provider.id === "wasm-nmt" || provider.id === "webllm") &&
      provider.state === "ready",
  );
  const currentMode = requestedMode === "enhanced" && enhancedProviderReady ? "enhanced" : "lite";
  const [capabilityCache, recipeCache, translationCache, logs] = await Promise.all([
    getCapabilityCacheSnapshot(),
    getRecipeCacheSnapshot(),
    getTranslationCacheSnapshot(),
    getRecentLogEvents(),
  ]);

  const summary: RuntimeSummary = {
    generatedAt: new Date().toISOString(),
    currentTabTitle: activeTabState.currentTabTitle,
    currentTabUrl: activeTabState.currentTabUrl,
    capability: activeTabState.capability,
    entries: activeTabState.entries,
    nativeSupported: providers.some(
      (provider) => provider.id === "native-site-switch" && provider.state !== "unsupported",
    ),
    lightweightMode: extensionState.lightweightMode,
    fallbackAvailable: providers.some(
      (provider) =>
        provider.id !== "native-site-switch" &&
        provider.id !== "browser-built-in-translation" &&
        provider.id !== "lmstudio" &&
        provider.state === "ready",
    ),
    defaultTargetLanguage: settings.defaultTargetLanguage,
    nativeFirst: settings.nativeFirst,
    debug: settings.debug,
    preferredFallbackProvider: settings.preferredFallbackProvider,
    preferOllama: settings.preferOllama,
    preferOfflineFallback: settings.preferOfflineFallback,
    ollamaBaseUrl: settings.ollamaBaseUrl,
    recipeCacheEnabled: settings.recipeCacheEnabled,
    recipeCacheTtlHours: settings.recipeCacheTtlHours,
    llmRecipeAssistEnabled: settings.llmRecipeAssistEnabled,
    minConfidenceForSkippingLlm: settings.minConfidenceForSkippingLlm,
    allowRecipeAutoPromote: settings.allowRecipeAutoPromote,
    wasmNmtEnabled: settings.wasmNmtEnabled,
    wasmNmtAutoInitialize: settings.wasmNmtAutoInitialize,
    webllmEnabled: settings.webllmEnabled,
    webllmAutoWarmup: settings.webllmAutoWarmup,
    preferredWebllmModel: settings.preferredWebllmModel,
    startupMode: settings.startupMode,
    currentMode,
    runtimeMode: runtimeModeState.currentMode,
    providerPriorityOrder: settings.providerPriorityOrder,
    currentLanguagePair: {
      source: activeTabState.capability?.pageLang,
      target: settings.defaultTargetLanguage,
    },
    currentCapabilitySource: activeTabState.capability?.capabilitySource,
    recipeMatched: Boolean(activeTabState.capability?.recipeMatched),
    lastRecipeVerification: activeTabState.capability?.lastRecipeVerification ?? "none",
    diagnosticsEnabled: settings.diagnosticsEnabled,
    performanceTracingEnabled: settings.performanceTracingEnabled,
    cacheEnabled: settings.cacheEnabled,
    translationCacheEnabled: settings.translationCacheEnabled,
    maxRecentLogs: settings.maxRecentLogs,
    maxCacheEntries: settings.maxCacheEntries,
    browserTarget,
    permissionSummary,
    currentPageSummary: {
      url: activeTabState.currentTabUrl,
      pageLanguage: activeTabState.capability?.pageLang,
      capabilitySource: activeTabState.capability?.capabilitySource,
      switchMode: activeTabState.capability?.switchMode,
      activeProvider: activeTabState.sessionState?.activeProvider,
      providerSelectionReason: activeTabState.sessionState?.providerSelectionReason,
      latestRouteTrace: activeTabState.sessionState?.latestRouteTrace,
      uiStatus: activeTabState.sessionState?.uiStatus,
    },
    cacheSummary: {
      capability: {
        hits: getCounter(metrics, "cache.capability.hit"),
        misses: getCounter(metrics, "cache.capability.miss"),
        entries: capabilityCache.entries,
      },
      recipe: {
        hits: getCounter(metrics, "cache.recipe.hit"),
        misses: getCounter(metrics, "cache.recipe.miss"),
        entries: recipeCache.entries,
      },
      translation: {
        hits: getCounter(metrics, "cache.translation.hit"),
        misses: getCounter(metrics, "cache.translation.miss"),
        entries: translationCache.entries,
      },
    },
    metrics,
    recentLogs: logs.slice(0, settings.maxRecentLogs),
    lastProviderSelection: metrics.recentProviderSelections[0],
    latestRouteTrace: activeTabState.sessionState?.latestRouteTrace ?? metrics.latestRouteTrace,
    activeTabSession: activeTabState.sessionState,
    recentTabSessions: recentSessions.slice(0, 6),
    releaseChecklist: RELEASE_CHECKLIST,
    verificationHighlights: getVerificationHighlights(webllmRuntimeState, {
      url: activeTabState.currentTabUrl,
      pageLanguage: activeTabState.capability?.pageLang,
      capabilitySource: activeTabState.capability?.capabilitySource,
      switchMode: activeTabState.capability?.switchMode,
      activeProvider: activeTabState.sessionState?.activeProvider,
      providerSelectionReason: activeTabState.sessionState?.providerSelectionReason,
      latestRouteTrace: activeTabState.sessionState?.latestRouteTrace,
      uiStatus: activeTabState.sessionState?.uiStatus,
    }),
    providers,
    webllmRuntimeState,
    webllmRuntimeNote: getWebLlmRuntimeNote(webllmRuntimeState),
    webllmDiagnostics: getWebLlmDiagnostics(webllmRuntimeState, browserTarget),
    recentProviderSummary: extensionState.recentProviderSummary,
  };

  await storeRecentProviderSummary({
    generatedAt: summary.generatedAt,
    activeTabUrl: summary.currentTabUrl,
    nativeSupported: summary.nativeSupported,
    fallbackAvailable: summary.fallbackAvailable,
    providers: providers.map((provider) => ({
      id: provider.id,
      state: provider.state,
    })),
  });

  return summary;
}

export async function saveDefaultTargetLanguage(code: string): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setDefaultTargetLanguage(code);
  });
}

export async function saveNativeFirst(nativeFirst: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setNativeFirst(nativeFirst);
  });
}

export async function saveDebug(debug: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setDebug(debug);
  });
}

export async function saveLightweightMode(lightweightMode: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setLightweightMode(lightweightMode);
  });
}

export async function savePreferredFallbackProvider(
  preferredFallbackProvider: TranslationProviderId,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setPreferredFallbackProvider(preferredFallbackProvider);
  });
}

export async function savePreferOllama(preferOllama: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setPreferOllama(preferOllama);
  });
}

export async function saveOllamaBaseUrl(ollamaBaseUrl: string): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setOllamaBaseUrl(ollamaBaseUrl);
  });
}

export async function saveRecipeCacheEnabled(recipeCacheEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setRecipeCacheEnabled(recipeCacheEnabled);
  });
}

export async function saveRecipeCacheTtlHours(
  recipeCacheTtlHours: number,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setRecipeCacheTtlHours(recipeCacheTtlHours);
  });
}

export async function saveLlmRecipeAssistEnabled(
  llmRecipeAssistEnabled: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setLlmRecipeAssistEnabled(llmRecipeAssistEnabled);
  });
}

export async function saveMinConfidenceForSkippingLlm(
  minConfidenceForSkippingLlm: number,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setMinConfidenceForSkippingLlm(minConfidenceForSkippingLlm);
  });
}

export async function saveAllowRecipeAutoPromote(
  allowRecipeAutoPromote: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setAllowRecipeAutoPromote(allowRecipeAutoPromote);
  });
}

export async function saveWasmNmtEnabled(wasmNmtEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setWasmNmtEnabled(wasmNmtEnabled);
  });
}

export async function saveWasmNmtAutoInitialize(
  wasmNmtAutoInitialize: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setWasmNmtAutoInitialize(wasmNmtAutoInitialize);
  });
}

export async function savePreferOfflineFallback(
  preferOfflineFallback: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setPreferOfflineFallback(preferOfflineFallback);
  });
}

export async function saveProviderPriorityOrder(
  providerPriorityOrder: TranslationProviderId[],
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setProviderPriorityOrder(providerPriorityOrder);
  });
}

export async function saveWebllmEnabled(webllmEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setWebllmEnabled(webllmEnabled);
  });
}

export async function saveWebllmAutoWarmup(webllmAutoWarmup: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setWebllmAutoWarmup(webllmAutoWarmup);
  });
}

export async function savePreferredWebllmModel(
  preferredWebllmModel: string,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setPreferredWebllmModel(preferredWebllmModel);
  });
}

export async function saveStartupMode(startupMode: StartupMode): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setStartupMode(startupMode);
    await clearRuntimeModeOverride();
  });
}

export async function saveDiagnosticsEnabled(diagnosticsEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setDiagnosticsEnabled(diagnosticsEnabled);
  });
}

export async function savePerformanceTracingEnabled(
  performanceTracingEnabled: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setPerformanceTracingEnabled(performanceTracingEnabled);
  });
}

export async function saveCacheEnabled(cacheEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setCacheEnabled(cacheEnabled);
  });
}

export async function saveTranslationCacheEnabled(
  translationCacheEnabled: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setTranslationCacheEnabled(translationCacheEnabled);
  });
}

export async function saveMaxRecentLogs(maxRecentLogs: number): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setMaxRecentLogs(maxRecentLogs);
  });
}

export async function saveMaxCacheEntries(maxCacheEntries: number): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setMaxCacheEntries(maxCacheEntries);
  });
}

export async function saveRuntimeMode(runtimeMode: RuntimeMode): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setRuntimeMode(runtimeMode, `Runtime mode manually switched to ${runtimeMode}.`);
  });
}

export async function resetRuntimeMode(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetRuntimeModeState();
  });
}

export async function runResetCaches(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetCaches();
  });
}

export async function runResetCapabilityCache(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetCapabilityCache();
  });
}

export async function runResetRecipeCache(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetRecipeCacheOnly();
  });
}

export async function runResetTranslationCache(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetTranslationCacheOnly();
  });
}

export async function runResetProviderStates(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetProviderStates();
  });
}

export async function runResetAllSettings(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetAllSettings();
  });
}

export async function initializeWebLlm(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfterProviderTask("provider.initialize", "webllm");
}

export async function warmupWebLlm(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfterProviderTask("provider.warmup", "webllm");
}

export async function retryWebLlm(): Promise<RuntimeSummary> {
  return initializeWebLlm();
}

export async function initializeWasmNmt(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfterProviderTask("provider.initialize", "wasm-nmt");
}

export async function retryWasmNmt(): Promise<RuntimeSummary> {
  return initializeWasmNmt();
}

export async function openCurrentPageLanguageSwitcherHint(): Promise<string> {
  const activeTab = await getActiveTab();
  if (!activeTab?.id) {
    return "No active browser tab is available right now.";
  }

  await browser.tabs.update(activeTab.id, { active: true });
  return "The floating language switcher is injected into the active page. Reload the page once if you do not see it yet.";
}
