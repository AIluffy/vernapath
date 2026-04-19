import { getPermissionStatusSummary } from "~/lib/platform/browser/permissions";
import { getBrowserTargetCapabilities } from "~/lib/platform/browser/target";
import {
  removeCachedCapability,
  getScopedCapabilityCacheEntryCount,
} from "~/lib/domains/language/capability-cache";
import {
  invalidateRecipe,
  getScopedRecipeCacheEntryCount,
} from "~/lib/domains/language/recipe-cache";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/domains/language/orchestrator";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import type { PageDebugPanelSnapshot } from "~/lib/platform/messaging/protocol";
import {
  resolveLanguageForTab,
  type TargetTabContext,
} from "~/lib/platform/messaging/tab-language-runtime";
import {
  clearTabSessionState,
  getTabSessionState,
  type TabRuntimeSessionState,
} from "~/lib/platform/runtime/session-state";
import { filterRuntimeLogsForScope } from "~/lib/support/diagnostics/runtime-log-filter";
import { getRecentLogEvents } from "~/lib/support/shared/logger";
import { getMetricsSnapshot } from "~/lib/support/shared/metrics";
import { buildProviderSummaries } from "~/lib/support/observability/provider-summary";
import { getSettings } from "~/lib/platform/storage/settings";
import { getExtensionState } from "~/lib/platform/storage/state";
import {
  clearTranslationCacheScope,
  getTranslationCacheScopeEntryCount,
} from "~/lib/domains/translation/cache";
import {
  buildPageRouteExplanation,
  summarizeLatestRouteTrace,
} from "~/lib/domains/translation/route-trace";

interface SnapshotBuildOptions {
  forceFresh?: boolean;
  resolveCapability?: boolean;
  capabilityOverride?: SiteLanguageCapability;
  entriesOverride?: ResolvedLanguageEntry[];
  sessionOverride?: TabRuntimeSessionState | null;
}

function createEmptyCapability(): SiteLanguageCapability {
  return {
    supportedLanguages: [],
    confidence: 0,
    switchMode: "unknown",
  };
}

function buildEntries(capability: SiteLanguageCapability): ResolvedLanguageEntry[] {
  return resolveLanguageEntries(capability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]);
}

function buildRuntimeSummary(options: {
  session: TabRuntimeSessionState | null;
  capability: SiteLanguageCapability;
  settings: Awaited<ReturnType<typeof getSettings>>;
  currentMode: "lite" | "enhanced";
  routeExplanation: ReturnType<typeof buildPageRouteExplanation>;
}): PageDebugPanelSnapshot["runtime"] {
  const { session, capability, settings, currentMode, routeExplanation } = options;
  const configuredStrategy = settings.nativeFirst
    ? `Native First · ${currentMode}`
    : `Fallback First · ${currentMode}`;

  if (session?.uiStatus === "switching") {
    return {
      configuredStrategy,
      activeStrategy: settings.nativeFirst ? "Native switching" : "Fallback translation",
      currentStage: settings.nativeFirst ? "Native switch in progress" : "Fallback in progress",
      stageDetail: settings.nativeFirst
        ? "The runtime is trying the page's native language switch path before any fallback provider."
        : "The runtime is executing the translation fallback path for the current page.",
      selectedProvider: routeExplanation.selectedProvider,
      selectionReason: routeExplanation.selectionReason,
      primaryFailureReason: routeExplanation.primaryFailureReason,
      failureReason: routeExplanation.failureReason,
      latestRoute: routeExplanation,
    };
  }

  if (session?.activeProvider === "native-site-switch") {
    return {
      configuredStrategy,
      activeStrategy: "Native switching",
      currentStage:
        session.lastSwitchStatus === "failed"
          ? "Native switch failed"
          : session.lastSwitchStatus === "partial"
            ? "Native verification partial"
            : "Native switch complete",
      stageDetail:
        session.lastSwitchStatus === "failed"
          ? (session.providerSelectionReason ??
            "The native switch path failed and no translation fallback was invoked.")
          : capability.switchMode && capability.switchMode !== "unknown"
            ? `The page is using ${capability.switchMode} as its native switch path.`
            : "The page completed a native language switch on the current site.",
      selectedProvider: routeExplanation.selectedProvider,
      selectionReason: routeExplanation.selectionReason,
      primaryFailureReason: routeExplanation.primaryFailureReason,
      failureReason: routeExplanation.failureReason,
      latestRoute: routeExplanation,
    };
  }

  if (session?.activeProvider) {
    return {
      configuredStrategy,
      activeStrategy: "Fallback translation",
      currentStage:
        session.uiStatus === "failed"
          ? "Fallback failed"
          : session.uiStatus === "fallback"
            ? "Fallback applied"
            : "Fallback provider selected",
      stageDetail: session.latestRouteTrace
        ? summarizeLatestRouteTrace(session.latestRouteTrace)
        : (session.providerSelectionReason ??
          `The runtime selected ${session.activeProvider} for the current page fallback path.`),
      selectedProvider: routeExplanation.selectedProvider,
      selectionReason: routeExplanation.selectionReason,
      primaryFailureReason: routeExplanation.primaryFailureReason,
      failureReason: routeExplanation.failureReason,
      latestRoute: routeExplanation,
    };
  }

  if (
    capability.pageLang ||
    capability.switchMode !== "unknown" ||
    capability.detectorHits?.length ||
    capability.evidence?.length
  ) {
    return {
      configuredStrategy,
      activeStrategy: "Detection analysis",
      currentStage: "Detection complete",
      stageDetail: capability.capabilitySource
        ? `The current site has been analyzed with ${capability.capabilitySource} detection signals.`
        : "The current site has a fresh detection snapshot, but no switch action has run yet.",
      selectedProvider: routeExplanation.selectedProvider,
      selectionReason: routeExplanation.selectionReason,
      primaryFailureReason: routeExplanation.primaryFailureReason,
      failureReason: routeExplanation.failureReason,
      latestRoute: routeExplanation,
    };
  }

  return {
    configuredStrategy,
    activeStrategy: "Detection analysis",
    currentStage: "Awaiting detection",
    stageDetail:
      "Open refresh analysis to resolve the current site's language capability and route.",
    selectedProvider: routeExplanation.selectedProvider,
    selectionReason: routeExplanation.selectionReason,
    primaryFailureReason: routeExplanation.primaryFailureReason,
    failureReason: routeExplanation.failureReason,
    latestRoute: routeExplanation,
  };
}

async function buildSnapshot(
  target: TargetTabContext,
  options: SnapshotBuildOptions = {},
): Promise<PageDebugPanelSnapshot> {
  const settings = await getSettings();
  let session =
    options.sessionOverride !== undefined
      ? options.sessionOverride
      : await getTabSessionState(target.tabId);
  let capability = options.capabilityOverride ?? session?.lastCapability ?? createEmptyCapability();
  let entries = options.entriesOverride ?? buildEntries(capability);
  const shouldResolveCapability = options.resolveCapability !== false;

  if (shouldResolveCapability) {
    const resolved = await resolveLanguageForTab(target, {
      forceFresh: options.forceFresh,
      useRecipeCache: false,
      suppressPersistence: true,
      persistSession: false,
      debugAllowedActions: settings.debugEnabledActions,
    });
    capability = resolved.capability;
    entries = resolved.entries;
    session = await getTabSessionState(target.tabId);
  }

  const [
    extensionState,
    metrics,
    logs,
    permissionSummary,
    scopedCapabilityEntries,
    scopedRecipeEntries,
    scopedTranslationEntries,
  ] = await Promise.all([
    getExtensionState(),
    getMetricsSnapshot(),
    getRecentLogEvents(),
    getPermissionStatusSummary(target.url),
    target.url ? getScopedCapabilityCacheEntryCount(target.url) : 0,
    target.url ? getScopedRecipeCacheEntryCount(target.url) : 0,
    target.url ? getTranslationCacheScopeEntryCount(target.url) : 0,
  ]);
  const browserTarget = getBrowserTargetCapabilities();
  const currentMode =
    extensionState.lightweightMode || settings.startupMode === "lite" ? "lite" : "enhanced";
  const providers = await buildProviderSummaries(
    capability,
    settings,
    currentMode,
    browserTarget,
    permissionSummary,
  );
  const routeExplanation = buildPageRouteExplanation(
    session?.latestRouteTrace ?? metrics.latestRouteTrace,
  );

  return {
    settings: {
      debug: settings.debug,
      showFloatingSwitcher: settings.showFloatingSwitcher,
      diagnosticsEnabled: settings.diagnosticsEnabled,
      nativeFirst: settings.nativeFirst,
      fallbackTranslation: {
        selectedProviderId: settings.fallbackTranslation.selection.selectedProviderId,
      },
      currentMode,
      debugEnabledActions: settings.debugEnabledActions,
    },
    page: {
      url: target.url,
      title: target.title,
    },
    capability,
    entries,
    session: session ?? null,
    providers,
    cacheSummary: {
      capability: {
        hits: metrics.counters["cache.capability.hit"] ?? 0,
        misses: metrics.counters["cache.capability.miss"] ?? 0,
        entries: scopedCapabilityEntries,
      },
      recipe: {
        hits: metrics.counters["cache.recipe.hit"] ?? 0,
        misses: metrics.counters["cache.recipe.miss"] ?? 0,
        entries: scopedRecipeEntries,
      },
      translation: {
        hits: metrics.counters["cache.translation.hit"] ?? 0,
        misses: metrics.counters["cache.translation.miss"] ?? 0,
        entries: scopedTranslationEntries,
      },
    },
    recentLogs: filterRuntimeLogsForScope(logs, {
      tabId: target.tabId,
      url: target.url,
    }).slice(0, settings.maxRecentLogs),
    lastProviderSelection: metrics.recentProviderSelections[0],
    routeExplanation,
    latestRouteTrace: session?.latestRouteTrace ?? metrics.latestRouteTrace,
    runtime: buildRuntimeSummary({
      session: session ?? null,
      capability,
      settings,
      currentMode,
      routeExplanation,
    }),
  };
}

export async function getPageDebugPanelSnapshot(
  target: TargetTabContext,
  options: { forceFresh?: boolean } = {},
): Promise<PageDebugPanelSnapshot> {
  return buildSnapshot(target, {
    forceFresh: options.forceFresh,
    resolveCapability: true,
  });
}

export async function clearPageDebugPanelCaches(
  target: TargetTabContext,
): Promise<PageDebugPanelSnapshot> {
  const existingSession = await getTabSessionState(target.tabId);
  const preservedCapability = existingSession?.lastCapability ?? createEmptyCapability();
  const preservedEntries = buildEntries(preservedCapability);

  if (target.url) {
    await Promise.all([
      removeCachedCapability(target.url),
      invalidateRecipe(target.url),
      clearTranslationCacheScope(target.url),
    ]);
  }

  await clearTabSessionState(target.tabId);

  return buildSnapshot(target, {
    resolveCapability: false,
    capabilityOverride: preservedCapability,
    entriesOverride: preservedEntries,
    sessionOverride: null,
  });
}
