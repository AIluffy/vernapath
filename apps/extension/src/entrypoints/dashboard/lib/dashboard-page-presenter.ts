import appConfig from "~/app.config";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { getProviderStatusLabel } from "./status-display";
import { DEFAULT_DASHBOARD_TRANSLATOR, type DashboardTranslator } from "./dashboard-i18n";
import type { DashboardNotice, DashboardQuickAction, DashboardSummary } from "./dashboard-summary";

export interface DashboardStatusDetail {
  label: string;
  value: string;
}

export interface DashboardPageStaticText {
  pageTitle: string;
  pageDescription: string;
  loadingBadge: string;
  loadingTitle: string;
  loadingCopy: string;
  summaryAria: string;
  diagnosticsClear: string;
  diagnosticsAttention: string;
  diagnosticsClean: string;
}

export interface DashboardActionText {
  setupEngine: string;
  fixIssue: string;
  translateLocally: string;
  retrySitePath: string;
  refresh: string;
  retry: string;
  dismiss: string;
}

export interface DashboardUpdateText {
  translationRouteRequested: string;
  siteSwitchRequested: string;
  analysisRefreshed: string;
  sitePathRetried: string;
  latestSwitchRetried: string;
  noticeDismissed: string;
}

export interface DashboardPageViewModel {
  text: DashboardPageStaticText;
  actionText: DashboardActionText;
  updateText: DashboardUpdateText;
  statusDetails: DashboardStatusDetail[];
  readyTone: "neutral" | "accent" | "success" | "warning";
  dashboardStatusLabel: string;
  currentSiteLabel: string;
  targetLanguageLabel: string;
  heroTitle: string;
  heroCopy: string;
  routeSummary: string;
  pageLanguageLabel: string;
  primaryActionLabel: string;
  showRetrySitePath: boolean;
  generatedAtTitle: string;
  generatedAtRelativeTime: string;
  diagnosticsTitle: string;
  diagnosticsTone: "success" | "warning";
  diagnosticsBadgeLabel: string;
  diagnosticsVersionLastChecked: string;
  noticeActionLabels: Record<DashboardNotice["actions"][number], string>;
}

type DashboardProvider = DashboardSummary["providerSummary"]["providers"][number];

function createStaticText(i18n: DashboardTranslator): DashboardPageStaticText {
  return {
    pageTitle: i18n.t("dashboard.page.title"),
    pageDescription: i18n.t("dashboard.page.description"),
    loadingBadge: i18n.t("dashboard.loading.badge"),
    loadingTitle: i18n.t("dashboard.loading.title"),
    loadingCopy: i18n.t("dashboard.loading.copy"),
    summaryAria: i18n.t("dashboard.summary.aria"),
    diagnosticsClear: i18n.t("dashboard.diagnostics.clear"),
    diagnosticsAttention: i18n.t("dashboard.diagnostics.attention"),
    diagnosticsClean: i18n.t("dashboard.diagnostics.clean"),
  };
}

export function createDashboardActionText(i18n: DashboardTranslator): DashboardActionText {
  return {
    setupEngine: i18n.t("dashboard.action.setupEngine"),
    fixIssue: i18n.t("dashboard.action.fixIssue"),
    translateLocally: i18n.t("dashboard.action.translateLocally"),
    retrySitePath: i18n.t("dashboard.action.retrySitePath"),
    refresh: i18n.t("dashboard.action.refresh"),
    retry: i18n.t("dashboard.action.retry"),
    dismiss: i18n.t("dashboard.action.dismiss"),
  };
}

export function createDashboardUpdateText(i18n: DashboardTranslator): DashboardUpdateText {
  return {
    translationRouteRequested: i18n.t("dashboard.update.translationRouteRequested"),
    siteSwitchRequested: i18n.t("dashboard.update.siteSwitchRequested"),
    analysisRefreshed: i18n.t("dashboard.update.analysisRefreshed"),
    sitePathRetried: i18n.t("dashboard.update.sitePathRetried"),
    latestSwitchRetried: i18n.t("dashboard.update.latestSwitchRetried"),
    noticeDismissed: i18n.t("dashboard.update.noticeDismissed"),
  };
}

export function getRecommendedDashboardAction(
  summary: DashboardSummary,
): DashboardQuickAction | undefined {
  return (
    summary.quickActions.recommended[0] ?? summary.quickActions.all.find((entry) => !entry.active)
  );
}

function getLanguageLabel(code: string, i18n: DashboardTranslator): string {
  if (!code) {
    return i18n.t("language.unknown");
  }

  if (code === "auto") {
    return i18n.t("language.auto");
  }

  try {
    return i18n.languageLabel(code);
  } catch (error: unknown) {
    reportSuppressedError("dashboard-page", "Failed to resolve display language label.", error, {
      code,
    });
    return code.toUpperCase();
  }
}

function getCurrentSiteLabel(summary: DashboardSummary, i18n: DashboardTranslator): string {
  if (summary.emptyState) {
    return i18n.t("dashboard.site.none");
  }

  const url = summary.topBar.targetUrl;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch (error: unknown) {
    reportSuppressedError("dashboard-page", "Failed to parse current site URL.", error, { url });
    return i18n.t("dashboard.site.none");
  }
}

function getReadyTone(summary: DashboardSummary): DashboardPageViewModel["readyTone"] {
  if (!summary.emptyState && summary.notices.length === 0) {
    return "success";
  }

  return summary.emptyState ? "neutral" : "warning";
}

function getDashboardStatusLabel(summary: DashboardSummary, i18n: DashboardTranslator): string {
  if (summary.emptyState) {
    return i18n.t("dashboard.status.idle");
  }

  if (summary.notices.length > 0) {
    return i18n.t("dashboard.status.needsSetup");
  }

  return i18n.t("dashboard.status.ready");
}

function getHeroTitle(summary: DashboardSummary, i18n: DashboardTranslator): string {
  if (summary.emptyState) {
    return i18n.t("dashboard.hero.empty.title");
  }

  if (summary.notices.length > 0) {
    return i18n.t("dashboard.hero.attention.title");
  }

  return i18n.t("dashboard.hero.ready.title");
}

function getHeroCopy(summary: DashboardSummary, i18n: DashboardTranslator): string {
  if (summary.emptyState) {
    return i18n.t("dashboard.hero.empty.copy");
  }

  return summary.settings.nativeFirst
    ? i18n.t("dashboard.hero.native.copy")
    : i18n.t("dashboard.hero.translation.copy");
}

function getRouteSummary(summary: DashboardSummary, i18n: DashboardTranslator): string {
  if (summary.emptyState) {
    return i18n.t("dashboard.route.noActivePage");
  }

  return summary.settings.nativeFirst
    ? i18n.t("dashboard.card.siteLanguageFirst")
    : i18n.t("dashboard.card.translationFirst");
}

function getPageLanguageLabel(summary: DashboardSummary, i18n: DashboardTranslator): string {
  if (summary.emptyState) {
    return i18n.t("language.unknown");
  }

  return getLanguageLabel(
    summary.pageSummary.currentLanguage || summary.pageSummary.pageLanguage,
    i18n,
  );
}

function getPrimaryActionLabel(
  summary: DashboardSummary,
  i18n: DashboardTranslator,
  actionText: DashboardActionText,
): string {
  if (summary.emptyState) {
    return actionText.setupEngine;
  }

  if (summary.notices.length > 0) {
    return actionText.fixIssue;
  }

  const action = getRecommendedDashboardAction(summary);
  if (action?.mode === "translation") {
    return actionText.translateLocally;
  }

  return i18n.t("dashboard.action.switchTo", {
    language: getLanguageLabel(summary.settings.defaultTargetLanguage, i18n),
  });
}

function getProviderStateLabel(
  provider: DashboardProvider | undefined,
  i18n: DashboardTranslator,
): string {
  if (!provider) {
    return getProviderStatusLabel("unavailable", i18n);
  }

  return getProviderStatusLabel(provider.state, i18n);
}

function getFallbackEngineLabel(summary: DashboardSummary, i18n: DashboardTranslator): string {
  const translationProvider = summary.providerSummary.providers.find(
    (provider) => provider.id === summary.settings.activeTranslationProviderId,
  );
  const fallbackName =
    translationProvider?.name ?? summary.providerSummary.activeTranslationProvider;
  const fallbackState = getProviderStateLabel(translationProvider, i18n);

  return fallbackState ? `${fallbackName} · ${fallbackState}` : fallbackName;
}

function buildStatusDetails(
  summary: DashboardSummary,
  i18n: DashboardTranslator,
  labels: {
    currentSiteLabel: string;
    pageLanguageLabel: string;
    targetLanguageLabel: string;
    strategyLabel: string;
  },
): DashboardStatusDetail[] {
  return [
    {
      label: i18n.t("dashboard.fact.currentSite"),
      value: labels.currentSiteLabel,
    },
    {
      label: i18n.t("dashboard.fact.pageLanguage"),
      value: labels.pageLanguageLabel,
    },
    {
      label: i18n.t("dashboard.fact.targetLanguage"),
      value: labels.targetLanguageLabel,
    },
    {
      label: i18n.t("dashboard.fact.currentStrategy"),
      value: labels.strategyLabel,
    },
    {
      label: i18n.t("dashboard.fact.localEngine"),
      value: getFallbackEngineLabel(summary, i18n),
    },
  ];
}

function createRelativeTimeFormat(i18n: DashboardTranslator): Intl.RelativeTimeFormat | null {
  return typeof Intl !== "undefined" && "RelativeTimeFormat" in Intl
    ? new Intl.RelativeTimeFormat(i18n.locale, { numeric: "auto" })
    : null;
}

function formatTime(value: string | undefined, i18n: DashboardTranslator): string {
  if (!value) {
    return i18n.t("dashboard.time.notCheckedTitle");
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(i18n.locale);
}

function formatRelativeUnit(
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  i18n: DashboardTranslator,
  relativeTimeFormat: Intl.RelativeTimeFormat | null,
): string {
  const rounded = Math.round(value);
  if (relativeTimeFormat) {
    return relativeTimeFormat.format(rounded, unit);
  }

  return rounded < 0
    ? i18n.t("dashboard.time.ago", { value: Math.abs(rounded), unit })
    : i18n.t("dashboard.time.in", { value: rounded, unit });
}

function formatRelativeTime(value: string | undefined, i18n: DashboardTranslator): string {
  if (!value) {
    return i18n.t("dashboard.time.notChecked");
  }

  const date = new Date(value);
  const diffMs = date.getTime() - Date.now();
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const absDiffMs = Math.abs(diffMs);
  const relativeTimeFormat = createRelativeTimeFormat(i18n);
  if (absDiffMs < 45_000) {
    return i18n.t("dashboard.time.justNow");
  }

  if (absDiffMs < 3_600_000) {
    return formatRelativeUnit(diffMs / 60_000, "minute", i18n, relativeTimeFormat);
  }

  if (absDiffMs < 86_400_000) {
    return formatRelativeUnit(diffMs / 3_600_000, "hour", i18n, relativeTimeFormat);
  }

  return formatRelativeUnit(diffMs / 86_400_000, "day", i18n, relativeTimeFormat);
}

function getDiagnosticsTitle(summary: DashboardSummary, i18n: DashboardTranslator): string {
  const issueCount = summary.notices.length;
  if (issueCount === 0) {
    return i18n.t("dashboard.diagnostics.noIssues");
  }

  return issueCount === 1
    ? i18n.t("dashboard.diagnostics.oneIssue")
    : i18n.t("dashboard.diagnostics.manyIssues", { count: issueCount });
}

function createNoticeActionLabels(
  i18n: DashboardTranslator,
): DashboardPageViewModel["noticeActionLabels"] {
  return {
    "retry-switch": i18n.t("dashboard.notice.retrySwitch"),
    "open-settings": i18n.t("dashboard.notice.openSettings"),
    dismiss: i18n.t("dashboard.notice.dismiss"),
  };
}

export function buildDashboardPageViewModel(
  summary: DashboardSummary | null,
  i18n: DashboardTranslator = DEFAULT_DASHBOARD_TRANSLATOR,
): DashboardPageViewModel {
  const text = createStaticText(i18n);
  const actionText = createDashboardActionText(i18n);
  const updateText = createDashboardUpdateText(i18n);
  const noticeActionLabels = createNoticeActionLabels(i18n);

  if (!summary) {
    return {
      text,
      actionText,
      updateText,
      statusDetails: [],
      readyTone: "neutral",
      dashboardStatusLabel: "",
      currentSiteLabel: "",
      targetLanguageLabel: "",
      heroTitle: "",
      heroCopy: "",
      routeSummary: "",
      pageLanguageLabel: "",
      primaryActionLabel: "",
      showRetrySitePath: false,
      generatedAtTitle: "",
      generatedAtRelativeTime: "",
      diagnosticsTitle: "",
      diagnosticsTone: "success",
      diagnosticsBadgeLabel: text.diagnosticsClear,
      diagnosticsVersionLastChecked: "",
      noticeActionLabels,
    };
  }

  const currentSiteLabel = getCurrentSiteLabel(summary, i18n);
  const targetLanguageLabel = getLanguageLabel(summary.settings.defaultTargetLanguage, i18n);
  const pageLanguageLabel = getPageLanguageLabel(summary, i18n);
  const strategyLabel = summary.settings.nativeFirst
    ? i18n.t("dashboard.card.siteLanguageFirst")
    : i18n.t("dashboard.card.translationFirst");
  const generatedAtRelativeTime = formatRelativeTime(summary.generatedAt, i18n);
  const diagnosticsTone = summary.notices.length === 0 ? "success" : "warning";
  const diagnosticsBadgeLabel =
    summary.notices.length === 0 ? text.diagnosticsClear : text.diagnosticsAttention;

  return {
    text,
    actionText,
    updateText,
    statusDetails: buildStatusDetails(summary, i18n, {
      currentSiteLabel,
      pageLanguageLabel,
      targetLanguageLabel,
      strategyLabel,
    }),
    readyTone: getReadyTone(summary),
    dashboardStatusLabel: getDashboardStatusLabel(summary, i18n),
    currentSiteLabel,
    targetLanguageLabel,
    heroTitle: getHeroTitle(summary, i18n),
    heroCopy: getHeroCopy(summary, i18n),
    routeSummary: getRouteSummary(summary, i18n),
    pageLanguageLabel,
    primaryActionLabel: getPrimaryActionLabel(summary, i18n, actionText),
    showRetrySitePath: summary.notices.some((notice) => notice.actions.includes("retry-switch")),
    generatedAtTitle: formatTime(summary.generatedAt, i18n),
    generatedAtRelativeTime,
    diagnosticsTitle: getDiagnosticsTitle(summary, i18n),
    diagnosticsTone,
    diagnosticsBadgeLabel,
    diagnosticsVersionLastChecked: i18n.t("dashboard.diagnostics.versionLastChecked", {
      version: appConfig.version,
      time: generatedAtRelativeTime,
    }),
    noticeActionLabels,
  };
}
