import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import {
  getPermissionStatusSummary,
  type PermissionStatusSummary,
} from "~/lib/platform/browser/permissions";
import { isDashboardPageUrl } from "~/lib/platform/browser/dashboard-page";
import {
  getBrowserTargetCapabilities,
  type BrowserTargetCapabilities,
} from "~/lib/platform/browser/target";
import { getCapabilityCacheSnapshot } from "~/lib/domains/language/capability-cache";
import { DEFAULT_FALLBACK_LANGUAGE_CODES } from "~/lib/domains/language/orchestrator";
import { getRecipeCacheSnapshot } from "~/lib/domains/language/recipe-cache";
import { getLocaleLabel } from "~/lib/domains/language/normalization/locale-matcher";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import {
  listTabSessionStates,
  type TabRuntimeSessionState,
} from "~/lib/platform/runtime/session-state";
import { resolveRuntimeMode, type RuntimeMode } from "~/lib/platform/runtime/mode-manager";
import { getRecentLogEvents, type RuntimeLogEvent } from "~/lib/support/shared/logger";
import { getTranslationCacheSnapshot } from "~/lib/domains/translation/cache";
import {
  buildProviderSummaries,
  type ProviderSummary,
} from "~/lib/support/observability/provider-summary";
import {
  getRegisteredTranslationProviders,
  type TranslationProviderId,
} from "~/lib/domains/translation/providers/base";
import {
  getFallbackTranslationProviderIds,
  getSelectedFallbackProviderId,
} from "~/lib/domains/translation/settings-store";
import { type StartupMode } from "~/lib/domains/settings/store";
import { getAppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";
import { resolveLanguagePreference } from "~/lib/domains/language/language-preferences";
import {
  getExtensionState,
  getStoredWebLlmCachedModels,
  getStoredWebLlmRuntimeState,
  getStoredWasmNmtRuntimeState,
  storeRecentProviderSummary,
  type RecentProviderSummary,
} from "~/lib/platform/storage/state";
import { filterRuntimeProviderIds } from "~/lib/platform/runtime/feature-flags";
import { getMetricsSnapshot, type MetricsSnapshot } from "~/lib/support/shared/metrics";
import {
  buildReleaseChecklist,
  buildVerificationHighlights,
  type ReleaseChecklistItem,
} from "~/lib/support/observability/release-checklist";
import type { LatestRouteTrace } from "~/lib/domains/translation/types";
import {
  buildPageRouteExplanation,
  type RouteTraceSummary,
} from "~/lib/domains/translation/route-trace";
import {
  resolveCapabilityFromActiveTab,
  type RuntimeTabCapabilityState,
} from "~/lib/support/observability/runtime-tab-context";

export type { ProviderId, ProviderSummary } from "~/lib/support/observability/provider-summary";
export * from "./runtime-actions";

export interface RuntimeSummary {
  generatedAt: string;
  currentTabTitle?: string;
  currentTabUrl?: string;
  capability: SiteLanguageCapability | null;
  entries: RuntimeTabCapabilityState["entries"];
  nativeSupported: boolean;
  lightweightMode: boolean;
  fallbackAvailable: boolean;
  defaultTargetLanguage: string;
  nativeFirst: boolean;
  debug: boolean;
  selectedFallbackProviderId: TranslationProviderId;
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
  fallbackProviderOrder: TranslationProviderId[];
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
    selectedProvider?: string;
    providerSelectionReason?: string;
    selectionReason?: string;
    primaryFailureReason?: string;
    failureReason?: string;
    latestRoute?: RouteTraceSummary;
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
  latestRoute?: RouteTraceSummary;
  latestRouteTrace?: LatestRouteTrace;
  activeTabSession?: TabRuntimeSessionState | null;
  recentTabSessions: TabRuntimeSessionState[];
  releaseChecklist: ReleaseChecklistItem[];
  verificationHighlights: string[];
  providers: ProviderSummary[];
  wasmNmtRuntimeState: StoredWasmNmtRuntimeState | null;
  webllmRuntimeState: StoredWebLlmRuntimeState | null;
  webllmRuntimeNote: string | null;
  webllmCachedModels: string[];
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

function getCounter(metrics: MetricsSnapshot, counterName: string): number {
  return metrics.counters[counterName] ?? 0;
}

function isReadyFallbackProvider(provider: ProviderSummary): boolean {
  return (
    provider.id !== "native-site-switch" &&
    provider.id !== "browser-built-in-translation" &&
    provider.kind === "provider" &&
    provider.fallbackEligible !== false &&
    provider.state === "ready"
  );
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

export async function getRuntimeSummary(): Promise<RuntimeSummary> {
  const settings = await getAppSettingsSnapshot();
  const [
    extensionState,
    activeTabState,
    metrics,
    recentSessions,
    runtimeModeState,
    wasmNmtRuntimeState,
    webllmRuntimeState,
    webllmCachedModels,
  ] = await Promise.all([
    getExtensionState(),
    resolveCapabilityFromActiveTab(),
    getMetricsSnapshot(),
    listTabSessionStates(),
    resolveRuntimeMode(settings),
    getStoredWasmNmtRuntimeState(),
    getStoredWebLlmRuntimeState(),
    getStoredWebLlmCachedModels(),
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
    webllmRuntimeState,
  );
  const enhancedProviderReady = providers.some((provider) => isReadyFallbackProvider(provider));
  const currentMode = requestedMode === "enhanced" && enhancedProviderReady ? "enhanced" : "lite";
  const [capabilityCache, recipeCache, translationCache, logs] = await Promise.all([
    getCapabilityCacheSnapshot(),
    getRecipeCacheSnapshot(),
    getTranslationCacheSnapshot(),
    getRecentLogEvents(),
  ]);
  const latestRouteTrace =
    activeTabState.sessionState?.latestRouteTrace ?? metrics.latestRouteTrace;
  const latestRoute = buildPageRouteExplanation(latestRouteTrace);
  const selectedFallbackProviderId = getSelectedFallbackProviderId(settings);
  const fallbackProviderOrder = getFallbackTranslationProviderIds(settings);
  const languagePreference = resolveLanguagePreference({
    capability: activeTabState.capability,
    settings,
  });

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
    fallbackAvailable: providers.some((provider) => isReadyFallbackProvider(provider)),
    defaultTargetLanguage: settings.defaultTargetLanguage,
    nativeFirst: settings.nativeFirst,
    debug: settings.debug,
    selectedFallbackProviderId,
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
    fallbackProviderOrder,
    currentLanguagePair: {
      source: languagePreference.sourceLanguage,
      target: languagePreference.targetLanguage,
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
      selectedProvider: latestRoute.selectedProvider,
      selectionReason: latestRoute.selectionReason,
      primaryFailureReason: latestRoute.primaryFailureReason,
      failureReason: latestRoute.failureReason,
      latestRoute,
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
    latestRoute,
    latestRouteTrace,
    activeTabSession: activeTabState.sessionState,
    recentTabSessions: recentSessions.slice(0, 6),
    releaseChecklist: buildReleaseChecklist({
      nativeSupported: providers.some(
        (provider) => provider.id === "native-site-switch" && provider.state !== "unsupported",
      ),
      providers,
      latestRouteTrace,
      fallbackTranslationState: activeTabState.sessionState?.fallbackTranslationState,
    }),
    verificationHighlights: buildVerificationHighlights({
      latestRouteTrace,
      providers,
      fallbackTranslationState: activeTabState.sessionState?.fallbackTranslationState,
      webllmRuntimeState,
    }),
    providers,
    wasmNmtRuntimeState,
    webllmRuntimeState,
    webllmRuntimeNote: getWebLlmRuntimeNote(webllmRuntimeState),
    webllmCachedModels,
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
