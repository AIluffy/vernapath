import { getActiveTab } from "~/modules/browser/tabs";
import {
  getPermissionStatusSummary,
  type PermissionStatusSummary,
} from "~/modules/browser/permissions";
import {
  getBrowserTargetCapabilities,
  type BrowserTargetCapabilities,
} from "~/modules/browser/target";
import { getCapabilityCacheSnapshot } from "~/modules/language/capability-cache";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/modules/language/orchestrator";
import { getRecipeCacheSnapshot } from "~/modules/language/recipe-cache";
import { getLocaleLabel } from "~/modules/language/normalization/locale-matcher";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/modules/language/types";
import type { LanguageResolvePayload } from "~/modules/messaging/protocol";
import { requestOffscreenTask, sendTabMessage } from "~/modules/messaging/rpc";
import {
  listTabSessionStates,
  getTabSessionState,
  updateTabSessionState,
  type TabRuntimeSessionState,
} from "~/modules/runtime/session-state";
import {
  clearRuntimeModeOverride,
  resetRuntimeModeState,
  resolveRuntimeMode,
  setRuntimeMode,
  type RuntimeMode,
} from "~/modules/runtime/mode-manager";
import {
  resetAllSettings,
  resetCaches,
  resetProviderStates,
} from "~/modules/runtime/reset-manager";
import { createLogger, getRecentLogEvents, type RuntimeLogEvent } from "~/modules/shared/logger";
import { getAiProviderById } from "~/modules/ai/registry";
import { warmupWebLlmRuntime } from "~/modules/ai/runtime/webllm-runtime";
import { getTranslationCacheSnapshot } from "~/modules/translation/cache";
import type {
  ProviderState,
  TranslationLanguagePair,
  TranslationProviderContext,
  TranslationProviderId,
  TranslationProviderStatus,
} from "~/modules/translation/providers/base";
import { toTranslationProviderStatusFromAiState } from "~/modules/translation/providers/base";
import { wasmNmtTranslationProvider } from "~/modules/translation/providers/wasm-nmt";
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
  type ExtensionSettings,
  type StartupMode,
} from "~/modules/storage/settings";
import {
  getExtensionState,
  setLightweightMode,
  storeRecentProviderSummary,
  type RecentProviderSummary,
} from "~/modules/storage/state";
import { getMetricsSnapshot, type MetricsSnapshot } from "~/modules/shared/metrics";
import { RELEASE_CHECKLIST, type ReleaseChecklistItem } from "~/modules/shared/release-checklist";

const logger = createLogger("runtime-summary");

export type ProviderId =
  | "native-site-switch"
  | "mock"
  | "ollama"
  | "wasm-nmt"
  | "lmstudio"
  | "webllm";

export interface ProviderSummary {
  id: ProviderId;
  name: string;
  state: ProviderState;
  description: string;
  detail: string;
  actionLabel: string;
  supported?: boolean;
  pairSupported?: boolean;
  pairSupportReason?: string;
  canInitialize?: boolean;
  canWarmup?: boolean;
  canRetry?: boolean;
  level: 1 | 2 | 3;
}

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
  activeTabSession?: TabRuntimeSessionState | null;
  recentTabSessions: TabRuntimeSessionState[];
  releaseChecklist: ReleaseChecklistItem[];
  providers: ProviderSummary[];
  recentProviderSummary?: RecentProviderSummary;
}

export const TARGET_LANGUAGE_OPTIONS = [...DEFAULT_FALLBACK_LANGUAGE_CODES].map((code) => ({
  code,
  label: getLocaleLabel(code),
}));

export const FALLBACK_PROVIDER_OPTIONS: Array<{
  value: TranslationProviderId;
  label: string;
}> = [
  { value: "ollama", label: "Ollama" },
  { value: "wasm-nmt", label: "WASM NMT" },
  { value: "webllm", label: "WebLLM" },
  { value: "mock", label: "Mock Translation" },
];

export const PROVIDER_PRIORITY_OPTIONS = FALLBACK_PROVIDER_OPTIONS.map((option) => option.value);

function createEmptyCapability(): SiteLanguageCapability {
  return {
    supportedLanguages: [],
    switchMode: "unknown",
    confidence: 0,
  };
}

function createProviderContext(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  sourceLanguage: string | undefined,
  targetLanguage: string,
  currentMode: "lite" | "enhanced",
): TranslationProviderContext {
  if (providerId === "ollama") {
    return {
      baseUrl: settings.ollamaBaseUrl,
      sourceLanguage,
      targetLanguage,
      currentMode,
      enabled: true,
    };
  }

  if (providerId === "wasm-nmt") {
    return {
      sourceLanguage,
      targetLanguage,
      currentMode,
      enabled: settings.wasmNmtEnabled,
    };
  }

  if (providerId === "webllm") {
    return {
      sourceLanguage,
      targetLanguage,
      currentMode,
      model: settings.preferredWebllmModel,
      enabled: settings.webllmEnabled,
      autoWarmup: settings.webllmAutoWarmup,
    };
  }

  return {
    sourceLanguage,
    targetLanguage,
    currentMode,
    enabled: true,
  };
}

function doesPairMatch(
  pair: TranslationLanguagePair,
  sourceLanguage: string | undefined,
  targetLanguage: string,
): boolean {
  const sourceMatches =
    pair.source === "any" ||
    !sourceLanguage ||
    sourceLanguage === "auto" ||
    pair.source === sourceLanguage;
  const targetMatches = pair.target === "any" || pair.target === targetLanguage;

  return sourceMatches && targetMatches;
}

function getPairSupport(
  providerId: ProviderId,
  status: TranslationProviderStatus | null,
  sourceLanguage: string | undefined,
  targetLanguage: string,
): { pairSupported: boolean; pairSupportReason: string } {
  const pairs = status?.supportedLanguagePairs ?? [];

  if (providerId === "native-site-switch") {
    return {
      pairSupported: status?.available ?? false,
      pairSupportReason:
        status?.available === false
          ? "Current site does not expose a native language switching path."
          : "Current site exposes a native switching path.",
    };
  }

  if (pairs.length === 0) {
    return {
      pairSupported: status?.available ?? false,
      pairSupportReason:
        "Provider does not expose explicit pair constraints and is treated as broadly capable when ready.",
    };
  }

  const pairSupported = pairs.some((pair) => doesPairMatch(pair, sourceLanguage, targetLanguage));

  return {
    pairSupported,
    pairSupportReason: pairSupported
      ? `Current pair ${sourceLanguage ?? "auto"} -> ${targetLanguage} is supported.`
      : `Current pair ${sourceLanguage ?? "auto"} -> ${targetLanguage} is not in the advertised supported set.`,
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
  const activeTab = await getActiveTab();
  if (!activeTab?.id || !activeTab.url) {
    const emptyCapability = createEmptyCapability();
    return {
      capability: null,
      entries: resolveLanguageEntries(emptyCapability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
    };
  }

  const sessionState = await getTabSessionState(activeTab.id);
  if (
    sessionState?.url === activeTab.url &&
    sessionState.lastCapability &&
    sessionState.lastCapabilityAt &&
    Date.now() - new Date(sessionState.lastCapabilityAt).getTime() < 20_000
  ) {
    logger.debug("Using tab session capability snapshot", {
      tabId: activeTab.id,
      url: activeTab.url,
    });
    return {
      activeTabId: activeTab.id,
      capability: sessionState.lastCapability,
      entries: resolveLanguageEntries(sessionState.lastCapability, [
        ...DEFAULT_FALLBACK_LANGUAGE_CODES,
      ]),
      currentTabTitle: activeTab.title,
      currentTabUrl: activeTab.url,
      sessionState,
    };
  }

  try {
    const response = await sendTabMessage(activeTab.id, {
      type: "language.resolve.local",
    });

    if (!response.ok) {
      throw new Error(response.error);
    }

    const data = response.data as LanguageResolvePayload;
    await updateTabSessionState(activeTab.id, {
      url: activeTab.url,
      title: activeTab.title,
      lastCapability: data.capability,
      lastCapabilityAt: new Date().toISOString(),
    });

    return {
      activeTabId: activeTab.id,
      capability: data.capability,
      entries: data.entries,
      currentTabTitle: activeTab.title,
      currentTabUrl: activeTab.url,
      sessionState: await getTabSessionState(activeTab.id),
    };
  } catch (error: unknown) {
    logger.warn("Failed to resolve capability in active tab", {
      error: error instanceof Error ? error.message : String(error),
      tabId: activeTab.id,
    });
    const emptyCapability = createEmptyCapability();
    return {
      activeTabId: activeTab.id,
      capability: null,
      entries: resolveLanguageEntries(emptyCapability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
      currentTabTitle: activeTab.title,
      currentTabUrl: activeTab.url,
      sessionState,
    };
  }
}

async function getManagedProviderStatus(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  sourceLanguage: string | undefined,
  targetLanguage: string,
  currentMode: "lite" | "enhanced",
): Promise<TranslationProviderStatus | null> {
  const context = createProviderContext(
    providerId,
    settings,
    sourceLanguage,
    targetLanguage,
    currentMode,
  );

  if (providerId === "wasm-nmt") {
    let status = await wasmNmtTranslationProvider.getStatus(context);

    if (
      settings.wasmNmtEnabled &&
      settings.wasmNmtAutoInitialize &&
      currentMode === "enhanced" &&
      (status.state === "download-required" || status.state === "checking")
    ) {
      status =
        (await wasmNmtTranslationProvider.initialize?.(context)) ??
        (await wasmNmtTranslationProvider.getStatus(context));
    }

    return status;
  }

  const provider = getAiProviderById(providerId);
  if (!provider) {
    return null;
  }

  let status = toTranslationProviderStatusFromAiState(await provider.getStatus());

  if (
    providerId === "webllm" &&
    settings.webllmEnabled &&
    settings.webllmAutoWarmup &&
    currentMode === "enhanced"
  ) {
    if (status.state === "download-required" || status.state === "checking") {
      await provider.ensureReady?.();
      status = toTranslationProviderStatusFromAiState(await provider.getStatus());
    }

    if (status.state === "ready") {
      await warmupWebLlmRuntime(context.model);
      status = toTranslationProviderStatusFromAiState(await provider.getStatus());
    }
  }

  return status;
}

async function buildProviderSummaries(
  capability: SiteLanguageCapability | null,
  settings: ExtensionSettings,
  currentMode: "lite" | "enhanced",
): Promise<ProviderSummary[]> {
  const nativeSupported = Boolean(
    capability?.supportedLanguages.some((option) => option.available),
  );
  const sourceLanguage = capability?.pageLang;
  const targetLanguage = settings.defaultTargetLanguage;
  const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;

  const providerStatuses = await Promise.all(
    (["mock", "ollama", "wasm-nmt", "webllm"] as const).map(
      async (providerId) =>
        [
          providerId,
          await getManagedProviderStatus(
            providerId,
            settings,
            sourceLanguage,
            targetLanguage,
            currentMode,
          ),
        ] as const,
    ),
  );
  const providerStatusMap = new Map(providerStatuses);
  const mockStatus = providerStatusMap.get("mock") ?? null;
  const ollamaStatus = providerStatusMap.get("ollama") ?? null;
  const wasmStatus = providerStatusMap.get("wasm-nmt") ?? null;
  const webllmStatus = providerStatusMap.get("webllm") ?? null;

  const nativePair = getPairSupport(
    "native-site-switch",
    {
      id: "mock",
      kind: "mock",
      label: "Native Site Switch",
      description: "",
      state: nativeSupported ? "ready" : "unsupported",
      available: nativeSupported,
      detail: "",
      checkedAt: new Date().toISOString(),
    },
    sourceLanguage,
    targetLanguage,
  );
  const mockPair = getPairSupport("mock", mockStatus, sourceLanguage, targetLanguage);
  const ollamaPair = getPairSupport("ollama", ollamaStatus, sourceLanguage, targetLanguage);
  const wasmPair = getPairSupport("wasm-nmt", wasmStatus, sourceLanguage, targetLanguage);
  const webllmPair = getPairSupport("webllm", webllmStatus, sourceLanguage, targetLanguage);

  return [
    {
      id: "native-site-switch",
      name: "Native Site Switch",
      state: nativeSupported ? (settings.nativeFirst ? "ready" : "checking") : "unsupported",
      description: "Use the website's own language switcher whenever possible.",
      detail: nativeSupported
        ? settings.nativeFirst
          ? "Current page exposes native language controls."
          : "Native capability is detected, but native-first is currently disabled."
        : "Current page does not expose a reliable native language switch.",
      actionLabel: nativeSupported ? "Available now" : "Unavailable here",
      supported: nativeSupported,
      pairSupported: nativePair.pairSupported,
      pairSupportReason: nativePair.pairSupportReason,
      level: 1,
    },
    {
      id: "mock",
      name: mockStatus?.label ?? "Mock Translation",
      state: mockStatus?.state ?? "ready",
      description:
        mockStatus?.description ??
        "Simple local fallback that rewrites visible text so fallback behavior stays inspectable.",
      detail: mockStatus?.detail ?? "Always available as the deterministic last fallback provider.",
      actionLabel:
        settings.preferredFallbackProvider === "mock" ? "Selected fallback" : "Always available",
      supported: true,
      pairSupported: mockPair.pairSupported,
      pairSupportReason: mockPair.pairSupportReason,
      level: 1,
    },
    {
      id: "ollama",
      name: ollamaStatus?.label ?? "Ollama",
      state: ollamaStatus?.state ?? "offline",
      description:
        ollamaStatus?.description ??
        "Local server provider used when a compatible Ollama endpoint is reachable.",
      detail:
        ollamaStatus?.detail ??
        `No reachable Ollama service detected at ${settings.ollamaBaseUrl}.`,
      actionLabel:
        settings.preferredFallbackProvider === "ollama" || settings.preferOllama
          ? "Preferred when ready"
          : "Optional local fallback",
      supported: Boolean(ollamaStatus?.available),
      pairSupported: ollamaPair.pairSupported,
      pairSupportReason: ollamaPair.pairSupportReason,
      level: 2,
    },
    {
      id: "wasm-nmt",
      name: wasmStatus?.label ?? "WASM NMT",
      state: wasmStatus?.state ?? "unsupported",
      description:
        wasmStatus?.description ??
        "Lightweight offline translation baseline for deterministic browser-side fallback.",
      detail: wasmStatus?.detail ?? "WASM NMT baseline is not ready yet.",
      actionLabel:
        settings.preferredFallbackProvider === "wasm-nmt" || settings.preferOfflineFallback
          ? "Preferred offline fallback"
          : "Offline baseline",
      supported: wasmStatus?.state !== "unsupported",
      pairSupported: wasmPair.pairSupported,
      pairSupportReason: wasmPair.pairSupportReason,
      canInitialize:
        settings.wasmNmtEnabled &&
        wasmStatus?.state !== "ready" &&
        wasmStatus?.state !== "unsupported",
      canRetry: settings.wasmNmtEnabled && wasmStatus?.state === "error",
      level: 2,
    },
    {
      id: "lmstudio",
      name: "LM Studio",
      state: isOnline ? "not-installed" : "offline",
      description:
        "Desktop model host placeholder reserved for a future local provider integration.",
      detail: isOnline
        ? "Not connected in this phase; the card remains as an architectural placeholder."
        : "Offline environment detected; no local LM Studio checks were attempted.",
      actionLabel: "Future support",
      supported: false,
      pairSupported: false,
      pairSupportReason: "LM Studio is not integrated in this phase.",
      level: 2,
    },
    {
      id: "webllm",
      name: webllmStatus?.label ?? "WebLLM",
      state: webllmStatus?.state ?? "unsupported",
      description:
        webllmStatus?.description ??
        "Browser-side enhanced provider with initialization and warmup lifecycle management.",
      detail: webllmStatus?.detail ?? "Model assets and runtime wiring are not ready yet.",
      actionLabel:
        settings.preferredFallbackProvider === "webllm"
          ? "Selected enhanced fallback"
          : "Enhanced fallback",
      supported: webllmStatus?.state !== "unsupported" && webllmStatus?.state !== "not-installed",
      pairSupported: webllmPair.pairSupported,
      pairSupportReason: webllmPair.pairSupportReason,
      canInitialize:
        settings.webllmEnabled &&
        webllmStatus?.state !== "ready" &&
        webllmStatus?.state !== "unsupported" &&
        webllmStatus?.state !== "not-installed",
      canWarmup: settings.webllmEnabled && webllmStatus?.state === "ready",
      canRetry: settings.webllmEnabled && webllmStatus?.state === "error",
      level: 3,
    },
  ];
}

function getCounter(metrics: MetricsSnapshot, counterName: string): number {
  return metrics.counters[counterName] ?? 0;
}

export async function getRuntimeSummary(): Promise<RuntimeSummary> {
  const settings = await getSettings();
  const [extensionState, activeTabState, metrics, recentSessions, runtimeModeState] =
    await Promise.all([
      getExtensionState(),
      resolveCapabilityFromActiveTab(),
      getMetricsSnapshot(),
      listTabSessionStates(),
      resolveRuntimeMode(settings),
    ]);

  const requestedMode =
    extensionState.lightweightMode || settings.startupMode === "lite" ? "lite" : "enhanced";
  const providers = await buildProviderSummaries(
    activeTabState.capability,
    settings,
    requestedMode,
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
  const browserTarget = getBrowserTargetCapabilities();
  const permissionSummary = await getPermissionStatusSummary(activeTabState.currentTabUrl);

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
    activeTabSession: activeTabState.sessionState,
    recentTabSessions: recentSessions.slice(0, 6),
    releaseChecklist: RELEASE_CHECKLIST,
    providers,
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
  await setDefaultTargetLanguage(code);
  return getRuntimeSummary();
}

export async function saveNativeFirst(nativeFirst: boolean): Promise<RuntimeSummary> {
  await setNativeFirst(nativeFirst);
  return getRuntimeSummary();
}

export async function saveDebug(debug: boolean): Promise<RuntimeSummary> {
  await setDebug(debug);
  return getRuntimeSummary();
}

export async function saveLightweightMode(lightweightMode: boolean): Promise<RuntimeSummary> {
  await setLightweightMode(lightweightMode);
  return getRuntimeSummary();
}

export async function savePreferredFallbackProvider(
  preferredFallbackProvider: TranslationProviderId,
): Promise<RuntimeSummary> {
  await setPreferredFallbackProvider(preferredFallbackProvider);
  return getRuntimeSummary();
}

export async function savePreferOllama(preferOllama: boolean): Promise<RuntimeSummary> {
  await setPreferOllama(preferOllama);
  return getRuntimeSummary();
}

export async function saveOllamaBaseUrl(ollamaBaseUrl: string): Promise<RuntimeSummary> {
  await setOllamaBaseUrl(ollamaBaseUrl);
  return getRuntimeSummary();
}

export async function saveRecipeCacheEnabled(recipeCacheEnabled: boolean): Promise<RuntimeSummary> {
  await setRecipeCacheEnabled(recipeCacheEnabled);
  return getRuntimeSummary();
}

export async function saveRecipeCacheTtlHours(
  recipeCacheTtlHours: number,
): Promise<RuntimeSummary> {
  await setRecipeCacheTtlHours(recipeCacheTtlHours);
  return getRuntimeSummary();
}

export async function saveLlmRecipeAssistEnabled(
  llmRecipeAssistEnabled: boolean,
): Promise<RuntimeSummary> {
  await setLlmRecipeAssistEnabled(llmRecipeAssistEnabled);
  return getRuntimeSummary();
}

export async function saveMinConfidenceForSkippingLlm(
  minConfidenceForSkippingLlm: number,
): Promise<RuntimeSummary> {
  await setMinConfidenceForSkippingLlm(minConfidenceForSkippingLlm);
  return getRuntimeSummary();
}

export async function saveAllowRecipeAutoPromote(
  allowRecipeAutoPromote: boolean,
): Promise<RuntimeSummary> {
  await setAllowRecipeAutoPromote(allowRecipeAutoPromote);
  return getRuntimeSummary();
}

export async function saveWasmNmtEnabled(wasmNmtEnabled: boolean): Promise<RuntimeSummary> {
  await setWasmNmtEnabled(wasmNmtEnabled);
  return getRuntimeSummary();
}

export async function saveWasmNmtAutoInitialize(
  wasmNmtAutoInitialize: boolean,
): Promise<RuntimeSummary> {
  await setWasmNmtAutoInitialize(wasmNmtAutoInitialize);
  return getRuntimeSummary();
}

export async function savePreferOfflineFallback(
  preferOfflineFallback: boolean,
): Promise<RuntimeSummary> {
  await setPreferOfflineFallback(preferOfflineFallback);
  return getRuntimeSummary();
}

export async function saveProviderPriorityOrder(
  providerPriorityOrder: TranslationProviderId[],
): Promise<RuntimeSummary> {
  await setProviderPriorityOrder(providerPriorityOrder);
  return getRuntimeSummary();
}

export async function saveWebllmEnabled(webllmEnabled: boolean): Promise<RuntimeSummary> {
  await setWebllmEnabled(webllmEnabled);
  return getRuntimeSummary();
}

export async function saveWebllmAutoWarmup(webllmAutoWarmup: boolean): Promise<RuntimeSummary> {
  await setWebllmAutoWarmup(webllmAutoWarmup);
  return getRuntimeSummary();
}

export async function savePreferredWebllmModel(
  preferredWebllmModel: string,
): Promise<RuntimeSummary> {
  await setPreferredWebllmModel(preferredWebllmModel);
  return getRuntimeSummary();
}

export async function saveStartupMode(startupMode: StartupMode): Promise<RuntimeSummary> {
  await setStartupMode(startupMode);
  await clearRuntimeModeOverride();
  return getRuntimeSummary();
}

export async function saveDiagnosticsEnabled(diagnosticsEnabled: boolean): Promise<RuntimeSummary> {
  await setDiagnosticsEnabled(diagnosticsEnabled);
  return getRuntimeSummary();
}

export async function savePerformanceTracingEnabled(
  performanceTracingEnabled: boolean,
): Promise<RuntimeSummary> {
  await setPerformanceTracingEnabled(performanceTracingEnabled);
  return getRuntimeSummary();
}

export async function saveCacheEnabled(cacheEnabled: boolean): Promise<RuntimeSummary> {
  await setCacheEnabled(cacheEnabled);
  return getRuntimeSummary();
}

export async function saveTranslationCacheEnabled(
  translationCacheEnabled: boolean,
): Promise<RuntimeSummary> {
  await setTranslationCacheEnabled(translationCacheEnabled);
  return getRuntimeSummary();
}

export async function saveMaxRecentLogs(maxRecentLogs: number): Promise<RuntimeSummary> {
  await setMaxRecentLogs(maxRecentLogs);
  return getRuntimeSummary();
}

export async function saveMaxCacheEntries(maxCacheEntries: number): Promise<RuntimeSummary> {
  await setMaxCacheEntries(maxCacheEntries);
  return getRuntimeSummary();
}

export async function saveRuntimeMode(runtimeMode: RuntimeMode): Promise<RuntimeSummary> {
  await setRuntimeMode(runtimeMode, `Runtime mode manually switched to ${runtimeMode}.`);
  return getRuntimeSummary();
}

export async function resetRuntimeMode(): Promise<RuntimeSummary> {
  await resetRuntimeModeState();
  return getRuntimeSummary();
}

export async function runResetCaches(): Promise<RuntimeSummary> {
  await resetCaches();
  return getRuntimeSummary();
}

export async function runResetProviderStates(): Promise<RuntimeSummary> {
  await resetProviderStates();
  return getRuntimeSummary();
}

export async function runResetAllSettings(): Promise<RuntimeSummary> {
  await resetAllSettings();
  return getRuntimeSummary();
}

export async function initializeWebLlm(): Promise<RuntimeSummary> {
  await requestOffscreenTask({
    task: "provider.initialize",
    providerId: "webllm",
  });
  return getRuntimeSummary();
}

export async function warmupWebLlm(): Promise<RuntimeSummary> {
  await requestOffscreenTask({
    task: "provider.warmup",
    providerId: "webllm",
  });
  return getRuntimeSummary();
}

export async function retryWebLlm(): Promise<RuntimeSummary> {
  return initializeWebLlm();
}

export async function initializeWasmNmt(): Promise<RuntimeSummary> {
  await requestOffscreenTask({
    task: "provider.initialize",
    providerId: "wasm-nmt",
  });
  return getRuntimeSummary();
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
