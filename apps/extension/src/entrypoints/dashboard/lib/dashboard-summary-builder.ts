import { getBrowserTargetCapabilities } from "~/lib/platform/browser/target";
import appConfig from "~/app.config";
import { getCapabilityCacheSnapshot } from "~/lib/domains/language/capability-cache";
import { getRecipeCacheSnapshot } from "~/lib/domains/language/recipe-cache";
import { resolveRuntimeMode } from "~/lib/platform/runtime/mode-manager";
import { getRecentLogEvents } from "~/lib/support/shared/logger";
import {
  buildTranslationPerformanceDashboardSummary,
  getMetricsSnapshot,
} from "~/lib/support/shared/metrics";
import { buildProviderSummaries } from "~/lib/support/observability/provider-summary";
import {
  getDismissedDashboardNoticeIds,
  getExtensionState,
  getStoredWebLlmRuntimeState,
} from "~/lib/platform/storage/state";
import { createRecipeSiteHost } from "~/lib/domains/settings/store";
import { getSelectedFallbackProviderId } from "~/lib/domains/translation/settings-store";
import { getAppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";
import { getTranslationCacheSnapshot } from "~/lib/domains/translation/cache";
import { getCapabilitySnapshot } from "./dashboard-capability-snapshot";
import {
  buildNoticeScope,
  buildNotices,
  buildProviderSummary,
  buildQuickActions,
  buildRelevantLogs,
  buildTimeline,
  classifySite,
} from "./dashboard-summary-presenters";
import type { DashboardSummary } from "./dashboard-summary-types";

export type {
  DashboardNotice,
  DashboardQuickAction,
  DashboardSummary,
  DashboardTimelineItem,
} from "./dashboard-summary-types";
export { buildNoticeScope } from "./dashboard-summary-presenters";

export async function getDashboardSummary(
  options: { forceFresh?: boolean } = {},
): Promise<DashboardSummary> {
  const settings = await getAppSettingsSnapshot();
  const [
    extensionState,
    runtimeModeState,
    metrics,
    logs,
    capabilitySnapshot,
    capabilityCache,
    recipeCache,
    translationCache,
    webllmRuntimeState,
  ] = await Promise.all([
    getExtensionState(),
    resolveRuntimeMode(settings),
    getMetricsSnapshot(),
    getRecentLogEvents(),
    getCapabilitySnapshot(options.forceFresh),
    getCapabilityCacheSnapshot(),
    getRecipeCacheSnapshot(),
    getTranslationCacheSnapshot(),
    getStoredWebLlmRuntimeState(),
  ]);

  const browserTarget = getBrowserTargetCapabilities();
  const requestedMode =
    extensionState.lightweightMode || settings.startupMode === "lite" ? "lite" : "enhanced";
  const providers = await buildProviderSummaries(
    capabilitySnapshot.capability,
    settings,
    requestedMode,
    browserTarget,
    capabilitySnapshot.permissionSummary,
    webllmRuntimeState,
  );
  const enhancedProviderReady = providers.some(
    (provider) =>
      (provider.id === "ollama" || provider.id === "wasm-nmt" || provider.id === "webllm") &&
      provider.state === "ready",
  );
  const currentMode = requestedMode === "enhanced" && enhancedProviderReady ? "enhanced" : "lite";
  const siteClassification = classifySite(capabilitySnapshot.capability);
  const relevantLogs = buildRelevantLogs(
    logs,
    capabilitySnapshot.targetTab,
    capabilitySnapshot.liveUrl,
  );
  const quickActions = buildQuickActions(capabilitySnapshot.entries, capabilitySnapshot.capability);
  const providerSummary = buildProviderSummary(
    providers,
    capabilitySnapshot,
    settings.nativeFirst,
    getSelectedFallbackProviderId(settings),
  );
  const noticeCandidates = buildNotices({
    providers,
    permissionSummary: capabilitySnapshot.permissionSummary,
    browserTarget,
    session: capabilitySnapshot.activeSession,
    classification: siteClassification,
    targetTab: capabilitySnapshot.targetTab,
    liveUrl: capabilitySnapshot.liveUrl,
    errorNotice: capabilitySnapshot.errorNotice,
  });
  const noticeScope = buildNoticeScope(capabilitySnapshot.targetTab, capabilitySnapshot.liveUrl);
  const dismissedIds = noticeScope ? await getDismissedDashboardNoticeIds(noticeScope) : [];
  const notices = noticeCandidates
    .filter((notice) => !dismissedIds.includes(notice.id))
    .map(({ dismissalScope: _dismissalScope, ...notice }) => notice);

  return {
    generatedAt: new Date().toISOString(),
    targetTab: capabilitySnapshot.targetTab,
    emptyState: capabilitySnapshot.emptyState,
    topBar: {
      appTitle: appConfig.pageTitles.dashboard,
      currentMode,
      runtimeMode: runtimeModeState.currentMode,
      targetTitle:
        capabilitySnapshot.liveTitle ?? capabilitySnapshot.targetTab?.title ?? "No page selected",
      targetUrl: capabilitySnapshot.liveUrl ?? capabilitySnapshot.targetTab?.url ?? "Unavailable",
      lastAnalyzedAt: capabilitySnapshot.lastAnalyzedAt,
    },
    settings: {
      defaultTargetLanguage: settings.defaultTargetLanguage,
      sourceLanguage: settings.sourceLanguage,
      nativeFirst: settings.nativeFirst,
      autoSwitchToDefaultLanguage: settings.autoSwitchToDefaultLanguage,
      showFloatingSwitcher: settings.showFloatingSwitcher,
      selectedFallbackProviderId: getSelectedFallbackProviderId(settings),
    },
    pageSummary: {
      pageLanguage: capabilitySnapshot.capability?.pageLang ?? "Unknown",
      currentLanguage: quickActions.currentLanguage,
      supportedLanguages: (capabilitySnapshot.capability?.supportedLanguages ?? []).map(
        (language) => ({
          code: language.code,
          label: language.label,
          available: language.available,
          active: Boolean(language.active),
        }),
      ),
      capabilitySource: capabilitySnapshot.capability?.capabilitySource ?? "unavailable",
      switchMode: capabilitySnapshot.capability?.switchMode ?? "unknown",
      siteClassification,
      localeDriven: siteClassification === "locale-driven",
      mixed: siteClassification === "mixed",
      serverRegionDriven: siteClassification === "server-region-driven",
      lastAnalyzedAt: capabilitySnapshot.lastAnalyzedAt,
    },
    quickActions,
    providerSummary,
    timeline: buildTimeline(
      capabilitySnapshot.capability,
      capabilitySnapshot.activeSession,
      relevantLogs,
    ),
    runtimeSnapshot: {
      capabilityCache: {
        hits: metrics.counters["cache.capability.hit"] ?? 0,
        misses: metrics.counters["cache.capability.miss"] ?? 0,
        entries: capabilityCache.entries,
      },
      recipeCache: {
        hits: metrics.counters["cache.recipe.hit"] ?? 0,
        misses: metrics.counters["cache.recipe.miss"] ?? 0,
        entries: recipeCache.entries,
      },
      translationCache: {
        hits: metrics.counters["cache.translation.hit"] ?? 0,
        misses: metrics.counters["cache.translation.miss"] ?? 0,
        entries: translationCache.entries,
      },
      runtimeMode: runtimeModeState.currentMode,
      activeProvider: providerSummary.activeProvider,
      siteRecipeDisabled: Boolean(
        capabilitySnapshot.liveUrl &&
        createRecipeSiteHost(capabilitySnapshot.liveUrl) &&
        settings.disabledRecipeHosts.includes(
          createRecipeSiteHost(capabilitySnapshot.liveUrl) ?? "",
        ),
      ),
    },
    translationPerformance: buildTranslationPerformanceDashboardSummary(
      metrics,
      capabilitySnapshot.liveUrl ?? capabilitySnapshot.targetTab?.url,
    ),
    notices,
  };
}
