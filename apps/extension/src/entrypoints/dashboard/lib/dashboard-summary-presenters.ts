import type { PermissionStatusSummary } from "~/lib/platform/browser/permissions";
import type { getBrowserTargetCapabilities } from "~/lib/platform/browser/target";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import { areLocalesEquivalent } from "~/lib/domains/language/normalization/locale-matcher";
import { filterRuntimeLogsForScope } from "~/lib/support/diagnostics/runtime-log-filter";
import type { RuntimeLogEvent } from "~/lib/support/shared/logger";
import type { ProviderSummary } from "~/lib/support/observability/provider-summary";
import type { DashboardTargetTabState } from "~/lib/platform/storage/state";
import type {
  DashboardCapabilitySnapshot,
  DashboardNotice,
  DashboardNoticeCandidate,
  DashboardSummary,
  DashboardTimelineItem,
  SiteClassification,
} from "./dashboard-summary-types";

export function formatProviderId(providerId?: string): string {
  if (!providerId) {
    return "Not selected";
  }

  return providerId.replace(/-/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

export function classifySite(capability: SiteLanguageCapability | null): SiteClassification {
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

export function buildRelevantLogs(
  logs: RuntimeLogEvent[],
  targetTab: DashboardTargetTabState | null,
  url?: string,
): RuntimeLogEvent[] {
  return filterRuntimeLogsForScope(logs, {
    tabId: targetTab?.tabId,
    url,
  });
}

export function buildTimeline(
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
      title: "Active translation provider chosen",
      detail: session.providerSelectionReason ?? formatProviderId(session.activeProvider),
      createdAt: session.lastSwitchAt,
    });
    items.push({
      id: "translation-applied",
      type: "translation-applied",
      title: "Translation applied",
      detail: `${formatProviderId(session.activeProvider)} handled the latest translation path.`,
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

export function buildProviderSummary(
  providers: ProviderSummary[],
  capabilitySnapshot: DashboardCapabilitySnapshot,
  nativeFirst: boolean,
  activeTranslationProviderId: string,
): DashboardSummary["providerSummary"] {
  const activeProvider =
    capabilitySnapshot.activeSession?.activeProvider ??
    (nativeFirst ? "native-site-switch" : activeTranslationProviderId);
  const nativeProvider = providers.find((provider) => provider.id === "native-site-switch");

  return {
    routingMode: "Active provider only",
    activeTranslationProvider: formatProviderId(activeTranslationProviderId),
    nativeSwitchAvailability:
      nativeProvider?.state === "ready" ? "Available on this page" : "Unavailable on this page",
    activeProvider: formatProviderId(activeProvider),
    providers,
  };
}

export function buildQuickActions(
  entries: ResolvedLanguageEntry[],
  capability: SiteLanguageCapability | null,
  defaultTargetLanguage?: string,
) {
  const currentLanguage =
    entries.find((entry) => entry.active)?.label ?? capability?.pageLang ?? "Unknown";
  const availableActions = entries
    .filter((entry) => entry.available)
    .map((entry) => ({
      code: entry.code,
      label: entry.label,
      mode: entry.mode,
      active: entry.active,
      available: entry.available,
      recommended: false,
    }));
  const inactiveActions = availableActions.filter((entry) => !entry.active);
  const defaultTargetAction = defaultTargetLanguage
    ? inactiveActions.find((entry) => areLocalesEquivalent(entry.code, defaultTargetLanguage))
    : undefined;
  const recommendedActions = [
    ...(defaultTargetAction ? [defaultTargetAction] : []),
    ...inactiveActions.filter((entry) => entry !== defaultTargetAction),
  ].slice(0, 3);
  const recommendedCodes = new Set(recommendedActions.map((entry) => entry.code));
  const allActions = availableActions.map((entry) => ({
    ...entry,
    recommended: recommendedCodes.has(entry.code),
  }));

  return {
    currentLanguage,
    recommended: recommendedActions.map((entry) => ({
      ...entry,
      recommended: true,
    })),
    all: allActions,
  };
}

export function buildNoticeScope(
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

export function buildNotices(args: {
  providers: ProviderSummary[];
  permissionSummary: PermissionStatusSummary;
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
      actions: ["retry-switch", "open-settings", "dismiss"],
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
      actions: ["open-settings", "dismiss"],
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
      actions: ["retry-switch", "dismiss"],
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
