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
import { getRecipeCacheSnapshot } from "~/lib/domains/language/recipe-cache";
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
import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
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
} from "~/lib/platform/storage/state";
import { getMetricsSnapshot, type MetricsSnapshot } from "~/lib/support/shared/metrics";
import {
  buildReleaseChecklist,
  buildVerificationHighlights,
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
import {
  DEFAULT_RUNTIME_SUMMARY_LIMITS,
  RUNTIME_SUMMARY_FIELDS,
  type RuntimeSummary,
  type RuntimeSummaryField,
  type RuntimeSummaryLimits,
} from "./runtime-summary-types";

export type { ProviderSummary } from "~/lib/support/observability/provider-summary";
export { DEFAULT_RUNTIME_SUMMARY_LIMITS, RUNTIME_SUMMARY_FIELDS } from "./runtime-summary-types";
export type {
  RuntimeSummary,
  RuntimeSummaryField,
  RuntimeSummaryLimits,
} from "./runtime-summary-types";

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

export interface RuntimeSummaryOptions {
  limits?: Partial<RuntimeSummaryLimits>;
}

type RuntimeSummarySlice<TFields extends readonly RuntimeSummaryField[]> = Pick<
  RuntimeSummary,
  TFields[number]
>;

function memoizeAsync<T>(load: () => Promise<T>): () => Promise<T> {
  let promise: Promise<T> | undefined;
  return () => {
    promise ??= load();
    return promise;
  };
}

function memoizeValue<T>(load: () => T): () => T {
  let loaded = false;
  let value: T;
  return () => {
    if (!loaded) {
      value = load();
      loaded = true;
    }

    return value;
  };
}

function normalizeLimit(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) {
    return fallback;
  }

  return Math.floor(value);
}

function normalizeRuntimeSummaryLimits(
  limits: Partial<RuntimeSummaryLimits> | undefined,
): RuntimeSummaryLimits {
  return {
    recentLogs: normalizeLimit(limits?.recentLogs, DEFAULT_RUNTIME_SUMMARY_LIMITS.recentLogs),
    recentTabSessions: normalizeLimit(
      limits?.recentTabSessions,
      DEFAULT_RUNTIME_SUMMARY_LIMITS.recentTabSessions,
    ),
    releaseChecklist: normalizeLimit(
      limits?.releaseChecklist,
      DEFAULT_RUNTIME_SUMMARY_LIMITS.releaseChecklist,
    ),
    verificationHighlights: normalizeLimit(
      limits?.verificationHighlights,
      DEFAULT_RUNTIME_SUMMARY_LIMITS.verificationHighlights,
    ),
  };
}

function limitList<T>(items: T[], limit: number): T[] {
  return limit === 0 ? [] : items.slice(0, limit);
}

function hasNativeSupport(providers: ProviderSummary[]): boolean {
  return providers.some(
    (provider) => provider.id === "native-site-switch" && provider.state !== "unsupported",
  );
}

function createRuntimeSummaryContext(options: RuntimeSummaryOptions = {}) {
  const limits = normalizeRuntimeSummaryLimits(options.limits);
  const generatedAt = new Date().toISOString();
  const settings = memoizeAsync(getAppSettingsSnapshot);
  const extensionState = memoizeAsync(getExtensionState);
  const activeTabState = memoizeAsync(resolveCapabilityFromActiveTab);
  const metrics = memoizeAsync(getMetricsSnapshot);
  const recentSessions = memoizeAsync(listTabSessionStates);
  const wasmNmtRuntimeState = memoizeAsync(getStoredWasmNmtRuntimeState);
  const webllmRuntimeState = memoizeAsync(getStoredWebLlmRuntimeState);
  const webllmCachedModels = memoizeAsync(getStoredWebLlmCachedModels);
  const browserTarget = memoizeValue(getBrowserTargetCapabilities);
  const runtimeModeState = memoizeAsync(async () => resolveRuntimeMode(await settings()));
  const permissionSummary = memoizeAsync(async () => {
    const activeTab = await activeTabState();
    return activeTab.currentTabUrl && !isDashboardPageUrl(activeTab.currentTabUrl)
      ? getPermissionStatusSummary(activeTab.currentTabUrl)
      : createNeutralPermissionSummary();
  });
  const requestedMode = memoizeAsync(async () => {
    const [extension, currentSettings] = await Promise.all([extensionState(), settings()]);
    return extension.lightweightMode || currentSettings.startupMode === "lite"
      ? "lite"
      : "enhanced";
  });
  const providers = memoizeAsync(async () => {
    const [activeTab, currentSettings, mode, permissions, webllmState] = await Promise.all([
      activeTabState(),
      settings(),
      requestedMode(),
      permissionSummary(),
      webllmRuntimeState(),
    ]);

    return buildProviderSummaries(
      activeTab.capability,
      currentSettings,
      mode,
      browserTarget(),
      permissions,
      webllmState,
    );
  });
  const currentMode = memoizeAsync(async () => {
    const [mode, providerSummaries] = await Promise.all([requestedMode(), providers()]);
    return mode === "enhanced" &&
      providerSummaries.some((provider) => isReadyFallbackProvider(provider))
      ? "enhanced"
      : "lite";
  });
  const cacheSnapshots = memoizeAsync(async () => {
    const [capability, recipe, translation] = await Promise.all([
      getCapabilityCacheSnapshot(),
      getRecipeCacheSnapshot(),
      getTranslationCacheSnapshot(),
    ]);
    return { capability, recipe, translation };
  });
  const logs = memoizeAsync(getRecentLogEvents);
  const latestRouteTrace = memoizeAsync(async () => {
    const [activeTab, metricSnapshot] = await Promise.all([activeTabState(), metrics()]);
    return activeTab.sessionState?.latestRouteTrace ?? metricSnapshot.latestRouteTrace;
  });
  const latestRoute = memoizeAsync(async () => buildPageRouteExplanation(await latestRouteTrace()));
  const selectedFallbackProviderId = memoizeAsync(async () =>
    getSelectedFallbackProviderId(await settings()),
  );
  const fallbackProviderOrder = memoizeAsync(async () =>
    getFallbackTranslationProviderIds(await settings()),
  );
  const languagePreference = memoizeAsync(async () => {
    const [activeTab, currentSettings] = await Promise.all([activeTabState(), settings()]);
    return resolveLanguagePreference({
      capability: activeTab.capability,
      settings: currentSettings,
    });
  });

  return {
    limits,
    generatedAt,
    settings,
    extensionState,
    activeTabState,
    metrics,
    recentSessions,
    wasmNmtRuntimeState,
    webllmRuntimeState,
    webllmCachedModels,
    browserTarget,
    runtimeModeState,
    permissionSummary,
    providers,
    currentMode,
    cacheSnapshots,
    logs,
    latestRouteTrace,
    latestRoute,
    selectedFallbackProviderId,
    fallbackProviderOrder,
    languagePreference,
  };
}

type RuntimeSummaryContext = ReturnType<typeof createRuntimeSummaryContext>;

async function resolveRuntimeSummaryField(
  context: RuntimeSummaryContext,
  field: RuntimeSummaryField,
): Promise<RuntimeSummary[RuntimeSummaryField]> {
  switch (field) {
    case "generatedAt":
      return context.generatedAt;
    case "currentTabTitle":
      return (await context.activeTabState()).currentTabTitle;
    case "currentTabUrl":
      return (await context.activeTabState()).currentTabUrl;
    case "capability":
      return (await context.activeTabState()).capability;
    case "entries":
      return (await context.activeTabState()).entries;
    case "nativeSupported":
      return hasNativeSupport(await context.providers());
    case "lightweightMode":
      return (await context.extensionState()).lightweightMode;
    case "fallbackAvailable":
      return (await context.providers()).some((provider) => isReadyFallbackProvider(provider));
    case "defaultTargetLanguage":
      return (await context.settings()).defaultTargetLanguage;
    case "nativeFirst":
      return (await context.settings()).nativeFirst;
    case "debug":
      return (await context.settings()).debug;
    case "selectedFallbackProviderId":
      return context.selectedFallbackProviderId();
    case "ollamaBaseUrl":
      return (await context.settings()).ollamaBaseUrl;
    case "recipeCacheEnabled":
      return (await context.settings()).recipeCacheEnabled;
    case "recipeCacheTtlHours":
      return (await context.settings()).recipeCacheTtlHours;
    case "llmRecipeAssistEnabled":
      return (await context.settings()).llmRecipeAssistEnabled;
    case "minConfidenceForSkippingLlm":
      return (await context.settings()).minConfidenceForSkippingLlm;
    case "allowRecipeAutoPromote":
      return (await context.settings()).allowRecipeAutoPromote;
    case "wasmNmtEnabled":
      return (await context.settings()).wasmNmtEnabled;
    case "wasmNmtAutoInitialize":
      return (await context.settings()).wasmNmtAutoInitialize;
    case "webllmEnabled":
      return (await context.settings()).webllmEnabled;
    case "webllmAutoWarmup":
      return (await context.settings()).webllmAutoWarmup;
    case "preferredWebllmModel":
      return (await context.settings()).preferredWebllmModel;
    case "startupMode":
      return (await context.settings()).startupMode;
    case "currentMode":
      return context.currentMode();
    case "runtimeMode":
      return (await context.runtimeModeState()).currentMode;
    case "fallbackProviderOrder":
      return context.fallbackProviderOrder();
    case "currentLanguagePair": {
      const preference = await context.languagePreference();
      return {
        source: preference.sourceLanguage,
        target: preference.targetLanguage,
      };
    }
    case "currentCapabilitySource":
      return (await context.activeTabState()).capability?.capabilitySource;
    case "recipeMatched":
      return Boolean((await context.activeTabState()).capability?.recipeMatched);
    case "lastRecipeVerification":
      return (await context.activeTabState()).capability?.lastRecipeVerification ?? "none";
    case "diagnosticsEnabled":
      return (await context.settings()).diagnosticsEnabled;
    case "performanceTracingEnabled":
      return (await context.settings()).performanceTracingEnabled;
    case "cacheEnabled":
      return (await context.settings()).cacheEnabled;
    case "translationCacheEnabled":
      return (await context.settings()).translationCacheEnabled;
    case "maxRecentLogs":
      return (await context.settings()).maxRecentLogs;
    case "maxCacheEntries":
      return (await context.settings()).maxCacheEntries;
    case "browserTarget":
      return context.browserTarget();
    case "permissionSummary":
      return context.permissionSummary();
    case "currentPageSummary": {
      const [activeTab, latestRoute] = await Promise.all([
        context.activeTabState(),
        context.latestRoute(),
      ]);
      return {
        url: activeTab.currentTabUrl,
        pageLanguage: activeTab.capability?.pageLang,
        capabilitySource: activeTab.capability?.capabilitySource,
        switchMode: activeTab.capability?.switchMode,
        activeProvider: activeTab.sessionState?.activeProvider,
        providerSelectionReason: activeTab.sessionState?.providerSelectionReason,
        selectedProvider: latestRoute.selectedProvider,
        selectionReason: latestRoute.selectionReason,
        primaryFailureReason: latestRoute.primaryFailureReason,
        failureReason: latestRoute.failureReason,
        latestRoute,
        latestRouteTrace: activeTab.sessionState?.latestRouteTrace,
        uiStatus: activeTab.sessionState?.uiStatus,
      };
    }
    case "cacheSummary": {
      const [metricSnapshot, caches] = await Promise.all([
        context.metrics(),
        context.cacheSnapshots(),
      ]);
      return {
        capability: {
          hits: getCounter(metricSnapshot, "cache.capability.hit"),
          misses: getCounter(metricSnapshot, "cache.capability.miss"),
          entries: caches.capability.entries,
        },
        recipe: {
          hits: getCounter(metricSnapshot, "cache.recipe.hit"),
          misses: getCounter(metricSnapshot, "cache.recipe.miss"),
          entries: caches.recipe.entries,
        },
        translation: {
          hits: getCounter(metricSnapshot, "cache.translation.hit"),
          misses: getCounter(metricSnapshot, "cache.translation.miss"),
          entries: caches.translation.entries,
        },
      };
    }
    case "metrics":
      return context.metrics();
    case "recentLogs": {
      const [recentLogs, currentSettings] = await Promise.all([context.logs(), context.settings()]);
      return limitList(
        recentLogs,
        Math.min(context.limits.recentLogs, currentSettings.maxRecentLogs),
      );
    }
    case "lastProviderSelection":
      return (await context.metrics()).recentProviderSelections[0];
    case "latestRoute":
      return context.latestRoute();
    case "latestRouteTrace":
      return context.latestRouteTrace();
    case "activeTabSession":
      return (await context.activeTabState()).sessionState;
    case "recentTabSessions":
      return limitList(await context.recentSessions(), context.limits.recentTabSessions);
    case "releaseChecklist": {
      const [activeTab, providerSummaries, latestRouteTrace] = await Promise.all([
        context.activeTabState(),
        context.providers(),
        context.latestRouteTrace(),
      ]);
      return limitList(
        buildReleaseChecklist({
          nativeSupported: hasNativeSupport(providerSummaries),
          providers: providerSummaries,
          latestRouteTrace,
          fallbackTranslationState: activeTab.sessionState?.fallbackTranslationState,
        }),
        context.limits.releaseChecklist,
      );
    }
    case "verificationHighlights": {
      const [activeTab, providerSummaries, latestRouteTrace, webllmRuntimeState] =
        await Promise.all([
          context.activeTabState(),
          context.providers(),
          context.latestRouteTrace(),
          context.webllmRuntimeState(),
        ]);
      return limitList(
        buildVerificationHighlights({
          latestRouteTrace,
          providers: providerSummaries,
          fallbackTranslationState: activeTab.sessionState?.fallbackTranslationState,
          webllmRuntimeState,
        }),
        context.limits.verificationHighlights,
      );
    }
    case "providers":
      return context.providers();
    case "wasmNmtRuntimeState":
      return context.wasmNmtRuntimeState();
    case "webllmRuntimeState":
      return context.webllmRuntimeState();
    case "webllmRuntimeNote":
      return getWebLlmRuntimeNote(await context.webllmRuntimeState());
    case "webllmCachedModels":
      return context.webllmCachedModels();
    case "webllmDiagnostics": {
      const runtimeState = await context.webllmRuntimeState();
      return getWebLlmDiagnostics(runtimeState, context.browserTarget());
    }
  }
}

export async function pickRuntimeSummary<const TFields extends readonly RuntimeSummaryField[]>(
  fields: TFields,
  options: RuntimeSummaryOptions = {},
): Promise<RuntimeSummarySlice<TFields>> {
  const context = createRuntimeSummaryContext(options);
  const summary: Partial<RuntimeSummary> = {};
  await Promise.all(
    fields.map(async (field) => {
      summary[field] = (await resolveRuntimeSummaryField(context, field)) as never;
    }),
  );

  return summary as RuntimeSummarySlice<TFields>;
}

export function pickSummary<const TFields extends readonly RuntimeSummaryField[]>(
  ...fields: TFields
): Promise<RuntimeSummarySlice<TFields>> {
  return pickRuntimeSummary(fields);
}

export async function getRuntimeSummary(
  options: RuntimeSummaryOptions = {},
): Promise<RuntimeSummary> {
  const summary = await pickRuntimeSummary(RUNTIME_SUMMARY_FIELDS, options);
  const providers = summary.providers;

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
