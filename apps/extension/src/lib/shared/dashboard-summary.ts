import {
  getPermissionStatusSummary,
  type PermissionStatusSummary,
} from "~/lib/browser/permissions";
import { getBrowserTargetCapabilities } from "~/lib/browser/target";
import {
  getCapabilityCacheSnapshot,
  removeCachedCapability,
} from "~/lib/language/capability-cache";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/language/orchestrator";
import { getRecipeCacheSnapshot, invalidateRecipe } from "~/lib/language/recipe-cache";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/language/types";
import type { LanguageResolvePayload } from "~/lib/messaging/protocol";
import { sendTabMessage } from "~/lib/messaging/rpc";
import { resolveLanguageForTab, switchLanguageForTab } from "~/lib/messaging/tab-language-runtime";
import { clearRuntimeModeOverride, resolveRuntimeMode } from "~/lib/runtime/mode-manager";
import { getLiveDashboardTargetTab } from "~/lib/runtime/dashboard-target";
import { getTabSessionState, updateTabSessionState } from "~/lib/runtime/session-state";
import { createLogger, getRecentLogEvents, type RuntimeLogEvent } from "~/lib/shared/logger";
import { getMetricsSnapshot } from "~/lib/shared/metrics";
import { buildProviderSummaries, type ProviderSummary } from "~/lib/shared/provider-summary";
import {
  dismissDashboardNotice as persistDismissedDashboardNotice,
  getDismissedDashboardNoticeIds,
  getExtensionState,
  pruneDismissedDashboardNotices,
  setLightweightMode,
  type DashboardTargetTabState,
} from "~/lib/storage/state";
import {
  createRecipeSiteHost,
  disableRecipeForHost,
  enableRecipeForHost,
  getSettings,
  setDefaultMode,
  setPreferredFallbackProvider,
  setStartupMode,
  updateSettings,
} from "~/lib/storage/settings";
import { clearTranslationCacheScope, getTranslationCacheSnapshot } from "~/lib/translation/cache";

const logger = createLogger("dashboard-summary");

type SiteClassification = "locale-driven" | "mixed" | "server-region-driven" | "unknown";
type NoticeAction = "retry-switch" | "switch-lite" | "open-settings" | "dismiss";
type TimelineType =
  | "capability-resolved"
  | "recipe-hit"
  | "recipe-miss"
  | "native-switch-attempted"
  | "verify-result"
  | "fallback-selected"
  | "translation-applied";

export interface DashboardQuickAction {
  code: string;
  label: string;
  mode: "native" | "translation";
  active: boolean;
  available: boolean;
  recommended: boolean;
}

export interface DashboardTimelineItem {
  id: string;
  type: TimelineType;
  title: string;
  detail: string;
  createdAt?: string;
}

export interface DashboardNotice {
  id: string;
  title: string;
  detail: string;
  tone: "neutral" | "accent";
  actions: NoticeAction[];
}

export interface DashboardSummary {
  generatedAt: string;
  targetTab: DashboardTargetTabState | null;
  emptyState: {
    title: string;
    detail: string;
  } | null;
  topBar: {
    appTitle: string;
    currentMode: "lite" | "enhanced";
    runtimeMode: string;
    targetTitle: string;
    targetUrl: string;
    lastAnalyzedAt?: string;
  };
  settings: {
    defaultTargetLanguage: string;
    sourceLanguage: string;
    nativeFirst: boolean;
    autoFallback: boolean;
    autoSwitchToDefaultLanguage: boolean;
    showFloatingSwitcher: boolean;
    preferredFallbackProvider: string;
    providerPriorityOrder: string[];
  };
  pageSummary: {
    pageLanguage: string;
    currentLanguage: string;
    supportedLanguages: Array<{
      code: string;
      label: string;
      available: boolean;
      active: boolean;
    }>;
    capabilitySource: string;
    switchMode: string;
    siteClassification: SiteClassification;
    localeDriven: boolean;
    mixed: boolean;
    serverRegionDriven: boolean;
    lastAnalyzedAt?: string;
  };
  quickActions: {
    currentLanguage: string;
    recommended: DashboardQuickAction[];
    all: DashboardQuickAction[];
  };
  providerSummary: {
    currentStrategy: string;
    currentFallbackProvider: string;
    nativeSwitchAvailability: string;
    activeProvider: string;
    providers: ProviderSummary[];
  };
  timeline: DashboardTimelineItem[];
  runtimeSnapshot: {
    capabilityCache: { hits: number; misses: number; entries: number };
    recipeCache: { hits: number; misses: number; entries: number };
    translationCache: { hits: number; misses: number; entries: number };
    runtimeMode: string;
    activeProvider: string;
    siteRecipeDisabled: boolean;
  };
  notices: DashboardNotice[];
}

interface DashboardCapabilitySnapshot {
  targetTab: DashboardTargetTabState | null;
  liveUrl?: string;
  liveTitle?: string;
  capability: SiteLanguageCapability | null;
  entries: ResolvedLanguageEntry[];
  lastAnalyzedAt?: string;
  emptyState: DashboardSummary["emptyState"];
  errorNotice?: DashboardNotice;
  permissionSummary: Awaited<ReturnType<typeof getPermissionStatusSummary>>;
  activeSession: Awaited<ReturnType<typeof getTabSessionState>>;
}

interface DashboardNoticeCandidate extends DashboardNotice {
  dismissalScope: string;
}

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

function formatProviderId(providerId?: string): string {
  if (!providerId) {
    return "Not selected";
  }

  return providerId.replace(/-/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function classifySite(capability: SiteLanguageCapability | null): SiteClassification {
  const hits = new Set(capability?.detectorHits ?? []);
  const localeSignals = ["locale-url", "locale-query"].filter((value) => hits.has(value)).length;
  const hasDomSignal = hits.has("dom-language-menu");
  const hasHrefLangSignal = hits.has("hreflang") || capability?.switchMode === "hreflang";
  const hasLocaleMap = Object.keys(capability?.localeMap ?? {}).length > 1;

  if (
    (hasDomSignal && (localeSignals > 0 || hasHrefLangSignal)) ||
    (localeSignals > 0 && hasHrefLangSignal)
  ) {
    return "mixed";
  }

  if (
    localeSignals > 0 ||
    capability?.switchMode === "url-path" ||
    capability?.switchMode === "query-param" ||
    hasLocaleMap
  ) {
    return "locale-driven";
  }

  if (hasHrefLangSignal) {
    return "server-region-driven";
  }

  return "unknown";
}

function buildRelevantLogs(
  logs: RuntimeLogEvent[],
  targetTab: DashboardTargetTabState | null,
  url?: string,
): RuntimeLogEvent[] {
  if (!targetTab?.tabId) {
    return [];
  }

  return logs.filter((log) => {
    const payload = log.payload ?? {};
    const payloadTabId = typeof payload.tabId === "number" ? payload.tabId : null;
    const payloadUrl = typeof payload.url === "string" ? payload.url : null;
    const payloadHref = typeof payload.href === "string" ? payload.href : null;
    const payloadActiveTabUrl =
      typeof payload.activeTabUrl === "string" ? payload.activeTabUrl : null;

    return (
      payloadTabId === targetTab.tabId ||
      payloadUrl === url ||
      payloadHref === url ||
      payloadActiveTabUrl === url
    );
  });
}

function buildTimeline(
  capability: SiteLanguageCapability | null,
  session: DashboardCapabilitySnapshot["activeSession"],
  logs: RuntimeLogEvent[],
): DashboardTimelineItem[] {
  const items: DashboardTimelineItem[] = [];

  if (capability) {
    items.push({
      id: "capability-resolved",
      type: "capability-resolved",
      title: "Capability resolved",
      detail: `${capability.capabilitySource ?? "unknown"} · ${capability.switchMode ?? "unknown"}`,
      createdAt: session?.lastCapabilityAt,
    });
    items.push({
      id: capability.recipeMatched ? "recipe-hit" : "recipe-miss",
      type: capability.recipeMatched ? "recipe-hit" : "recipe-miss",
      title: capability.recipeMatched ? "Recipe cache hit" : "Recipe cache miss",
      detail: capability.recipeMatched
        ? `Recipe verification: ${capability.lastRecipeVerification ?? "none"}`
        : "Heuristic or LLM path provided the latest capability snapshot.",
      createdAt: session?.lastCapabilityAt,
    });
  }

  if (session?.lastSwitchAt) {
    items.push({
      id: "native-switch-attempted",
      type: "native-switch-attempted",
      title: "Native switch attempted",
      detail: `Target ${session.lastSwitchTarget ?? "unknown"} · ${session.lastSwitchStatus ?? "unknown"}`,
      createdAt: session.lastSwitchAt,
    });
    items.push({
      id: "verify-result",
      type: "verify-result",
      title: "Verify result",
      detail:
        session.lastSwitchStatus === "success"
          ? "Verification accepted the latest switch result."
          : session.lastSwitchStatus === "partial"
            ? "Verification partially matched the requested language."
            : "Verification did not confirm the requested switch cleanly.",
      createdAt: session.lastSwitchAt,
    });
  }

  if (session?.activeProvider && session.activeProvider !== "native-site-switch") {
    items.push({
      id: "fallback-selected",
      type: "fallback-selected",
      title: "Fallback provider chosen",
      detail: session.providerSelectionReason ?? formatProviderId(session.activeProvider),
      createdAt: session.lastSwitchAt,
    });
    items.push({
      id: "translation-applied",
      type: "translation-applied",
      title: "Translation applied",
      detail: `${formatProviderId(session.activeProvider)} handled the latest fallback path.`,
      createdAt: session.lastSwitchAt,
    });
  }

  for (const log of logs.slice(0, 2)) {
    items.push({
      id: log.id,
      type: "capability-resolved",
      title: log.message,
      detail: `${log.scope} · ${log.level}`,
      createdAt: log.createdAt,
    });
  }

  return items
    .filter(
      (item, index, collection) =>
        collection.findIndex((candidate) => candidate.id === item.id) === index,
    )
    .sort((left, right) => (right.createdAt ?? "").localeCompare(left.createdAt ?? ""))
    .slice(0, 8);
}

function buildProviderSummary(
  providers: ProviderSummary[],
  capabilitySnapshot: DashboardCapabilitySnapshot,
  currentMode: "lite" | "enhanced",
  nativeFirst: boolean,
  preferredFallbackProvider: string,
): DashboardSummary["providerSummary"] {
  const activeProvider =
    capabilitySnapshot.activeSession?.activeProvider ??
    (nativeFirst ? "native-site-switch" : preferredFallbackProvider);
  const nativeProvider = providers.find((provider) => provider.id === "native-site-switch");

  return {
    currentStrategy: nativeFirst
      ? `Native First · ${currentMode === "enhanced" ? "enhanced fallback ready" : "lite fallback ready"}`
      : `Fallback first · ${currentMode}`,
    currentFallbackProvider: formatProviderId(preferredFallbackProvider),
    nativeSwitchAvailability:
      nativeProvider?.state === "ready" ? "Available on this page" : "Unavailable on this page",
    activeProvider: formatProviderId(activeProvider),
    providers,
  };
}

function buildQuickActions(
  entries: ResolvedLanguageEntry[],
  capability: SiteLanguageCapability | null,
) {
  const currentLanguage =
    entries.find((entry) => entry.active)?.label ?? capability?.pageLang ?? "Unknown";
  const availableActions = entries
    .filter((entry) => entry.available)
    .map((entry, index) => ({
      code: entry.code,
      label: entry.label,
      mode: entry.mode,
      active: entry.active,
      available: entry.available,
      recommended: !entry.active && index < 3,
    }));

  return {
    currentLanguage,
    recommended: availableActions.filter((entry) => entry.recommended).slice(0, 3),
    all: availableActions,
  };
}

function buildNoticeScope(
  targetTab: DashboardTargetTabState | null,
  liveUrl?: string,
): string | null {
  if (liveUrl) {
    return liveUrl;
  }

  if (targetTab?.tabId != null) {
    return `target-tab:${targetTab.tabId}:${targetTab.capturedAt}`;
  }

  return null;
}

function buildNotices(args: {
  providers: ProviderSummary[];
  permissionSummary: Awaited<ReturnType<typeof getPermissionStatusSummary>>;
  browserTarget: ReturnType<typeof getBrowserTargetCapabilities>;
  session: DashboardCapabilitySnapshot["activeSession"];
  classification: SiteClassification;
  targetTab: DashboardTargetTabState | null;
  liveUrl?: string;
  errorNotice?: DashboardNotice;
}): DashboardNoticeCandidate[] {
  const dismissalScope = buildNoticeScope(args.targetTab, args.liveUrl);
  if (!dismissalScope) {
    return [];
  }

  const notices: DashboardNoticeCandidate[] = [];
  const ollamaProvider = args.providers.find((provider) => provider.id === "ollama");
  const webllmProvider = args.providers.find((provider) => provider.id === "webllm");

  if (args.errorNotice) {
    notices.push({
      ...args.errorNotice,
      dismissalScope,
    });
  }

  if (ollamaProvider && (ollamaProvider.state === "offline" || ollamaProvider.state === "error")) {
    notices.push({
      id: "provider-offline",
      title: "Provider offline",
      detail: ollamaProvider.detail,
      tone: "accent",
      actions: ["retry-switch", "switch-lite", "open-settings", "dismiss"],
      dismissalScope,
    });
  }

  if (args.permissionSummary.blockedReason) {
    notices.push({
      id: "permission-missing",
      title: "Permission or page access blocked",
      detail: args.permissionSummary.blockedReason,
      tone: "accent",
      actions: ["open-settings", "dismiss"],
      dismissalScope,
    });
  }

  if (webllmProvider && webllmProvider.state === "unsupported") {
    notices.push({
      id: "webllm-unsupported",
      title: "WebLLM unsupported",
      detail: args.browserTarget.webllmConstraintNote,
      tone: "neutral",
      actions: ["switch-lite", "open-settings", "dismiss"],
      dismissalScope,
    });
  }

  if (args.session?.lastSwitchStatus === "failed") {
    notices.push({
      id: "native-verify-failed",
      title: "Latest switch verification failed",
      detail:
        args.session.lastError?.message ??
        "The latest native or fallback switch path did not verify successfully.",
      tone: "accent",
      actions: ["retry-switch", "switch-lite", "dismiss"],
      dismissalScope,
    });
  }

  if (args.classification === "server-region-driven") {
    notices.push({
      id: "server-region-driven",
      title: "Server-region-driven site detected",
      detail:
        "This page looks region- or alternate-driven, so native switching may depend on redirects or alternate URLs.",
      tone: "neutral",
      actions: ["retry-switch", "open-settings", "dismiss"],
      dismissalScope,
    });
  }

  return notices.filter(
    (notice, index, collection) =>
      collection.findIndex((candidate) => candidate.id === notice.id) === index,
  );
}

async function getCapabilitySnapshot(forceFresh = false): Promise<DashboardCapabilitySnapshot> {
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

export async function getDashboardSummary(
  options: { forceFresh?: boolean } = {},
): Promise<DashboardSummary> {
  const settings = await getSettings();
  const [
    extensionState,
    runtimeModeState,
    metrics,
    logs,
    capabilitySnapshot,
    capabilityCache,
    recipeCache,
    translationCache,
  ] = await Promise.all([
    getExtensionState(),
    resolveRuntimeMode(settings),
    getMetricsSnapshot(),
    getRecentLogEvents(),
    getCapabilitySnapshot(options.forceFresh),
    getCapabilityCacheSnapshot(),
    getRecipeCacheSnapshot(),
    getTranslationCacheSnapshot(),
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
    currentMode,
    settings.nativeFirst,
    settings.preferredFallbackProvider,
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

  if (noticeScope) {
    await pruneDismissedDashboardNotices(
      noticeScope,
      noticeCandidates.map((notice) => notice.id),
    );
  }

  return {
    generatedAt: new Date().toISOString(),
    targetTab: capabilitySnapshot.targetTab,
    emptyState: capabilitySnapshot.emptyState,
    topBar: {
      appTitle: "Language Dashboard",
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
      autoFallback: settings.autoFallback,
      autoSwitchToDefaultLanguage: settings.autoSwitchToDefaultLanguage,
      showFloatingSwitcher: settings.showFloatingSwitcher,
      preferredFallbackProvider: settings.preferredFallbackProvider,
      providerPriorityOrder: [...settings.providerPriorityOrder],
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
    notices,
  };
}

export async function refreshCurrentPageAnalysis(): Promise<DashboardSummary> {
  return getDashboardSummary({ forceFresh: true });
}

export async function runQuickLanguageAction(code: string): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  if (!target?.stored || !target.liveTab?.id || !target.analyzable) {
    return getDashboardSummary();
  }

  await switchLanguageForTab(
    {
      tabId: target.liveTab.id,
      url: target.liveTab.url ?? target.stored.url,
      title: target.liveTab.title ?? target.stored.title,
    },
    code,
  );

  return getDashboardSummary({ forceFresh: true });
}

export async function rerunNativeSwitchTest(): Promise<DashboardSummary> {
  const summary = await getDashboardSummary();
  const targetCode =
    summary.quickActions.recommended[0]?.code ??
    summary.quickActions.all.find((entry) => !entry.active)?.code;

  if (!targetCode) {
    return summary;
  }

  return runQuickLanguageAction(targetCode);
}

export async function clearCurrentPageCaches(): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  const url = target?.liveTab?.url ?? target?.stored.url;
  if (!target?.stored || !url) {
    return getDashboardSummary();
  }

  await Promise.all([
    removeCachedCapability(url),
    invalidateRecipe(url),
    clearTranslationCacheScope(url),
    updateTabSessionState(target.stored.tabId, {
      url,
      title: target.liveTab?.title ?? target.stored.title,
      lastCapability: undefined,
      lastCapabilityAt: undefined,
    }),
  ]);

  return getDashboardSummary({ forceFresh: true });
}

export async function disableRecipeForSite(): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  const url = target?.liveTab?.url ?? target?.stored.url;
  const host = url ? createRecipeSiteHost(url) : null;

  if (!url || !host) {
    return getDashboardSummary();
  }

  await disableRecipeForHost(host);
  await invalidateRecipe(url);
  await removeCachedCapability(url);

  return getDashboardSummary({ forceFresh: true });
}

export async function promoteCurrentRecipe(): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  const url = target?.liveTab?.url ?? target?.stored.url;
  const host = url ? createRecipeSiteHost(url) : null;
  if (!target?.stored || !target.liveTab?.id || !url) {
    return getDashboardSummary();
  }

  if (host) {
    await enableRecipeForHost(host);
  }

  const response = await sendTabMessage(target.liveTab.id, {
    type: "recipe.promote.local",
  });
  if (!response.ok) {
    throw new Error(response.error);
  }

  const data = response.data as LanguageResolvePayload;
  await updateTabSessionState(target.liveTab.id, {
    url,
    title: target.liveTab.title ?? target.stored.title,
    lastCapability: data.capability,
    lastCapabilityAt: new Date().toISOString(),
  });

  return getDashboardSummary({ forceFresh: true });
}

export async function dismissDashboardNotice(noticeId: string): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  const scope = buildNoticeScope(
    target?.stored ?? null,
    target?.liveTab?.url ?? target?.stored?.url,
  );
  if (scope) {
    await persistDismissedDashboardNotice(noticeId, scope);
  }
  return getDashboardSummary();
}

export async function switchToLiteMode(): Promise<DashboardSummary> {
  await Promise.all([
    setLightweightMode(true),
    setDefaultMode("lite"),
    setStartupMode("lite"),
    setPreferredFallbackProvider("mock"),
    updateSettings({
      preferOllama: false,
      providerPriorityOrder: ["mock", "wasm-nmt", "ollama", "webllm"],
    }),
  ]);
  await clearRuntimeModeOverride();

  return getDashboardSummary();
}
