<script lang="ts">
  import { untrack } from "svelte";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import appConfig from "~/app.config";
  import { reportSuppressedError } from "~/lib/support/shared/errors";
  import { STORAGE_ITEMS } from "~/lib/platform/storage/items";
  import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../lib/dashboard-i18n";
  import type { AlertAction, AlertMessage } from "../lib/error-display";
  import { formatRuntimeError } from "../lib/error-display";
  import { registerDashboardTabSync } from "../lib/dashboard-tab-sync";
  import {
    dismissDashboardNotice,
    getDashboardSummary,
    refreshCurrentPageAnalysis,
    rerunNativeSwitchTest,
    runQuickLanguageAction,
    type DashboardNotice,
    type DashboardQuickAction,
    type DashboardSummary,
  } from "../lib/dashboard-summary";
  import { getProviderStatusLabel } from "../lib/status-display";
  import ErrorBanner from "../components/ErrorBanner.svelte";
  import PageHeader from "../components/PageHeader.svelte";
  import StatusBadge from "../components/StatusBadge.svelte";
  import TranslationPerformancePanel from "../components/TranslationPerformancePanel.svelte";

  interface Props {
    navigate: (route: DashboardPageRoute) => void;
    i18n?: DashboardTranslator;
  }

  interface OverviewCard {
    title: string;
    primary: string;
    secondary: string;
    tone: "neutral" | "accent" | "success" | "warning";
  }

  type DashboardProvider = DashboardSummary["providerSummary"]["providers"][number];
  type NoticeAction = DashboardNotice["actions"][number];

  const REFRESH_INTERVAL_MS = 8_000;

  let { navigate, i18n = DEFAULT_DASHBOARD_TRANSLATOR }: Props = $props();
  let summary = $state<DashboardSummary | null>(null);
  let pendingAction = $state("");
  let updateNotice = $state<AlertMessage | null>(null);
  const actionText = $derived.by(() => ({
    setupEngine: i18n.t("dashboard.action.setupEngine"),
    fixIssue: i18n.t("dashboard.action.fixIssue"),
    translateLocally: i18n.t("dashboard.action.translateLocally"),
    retrySitePath: i18n.t("dashboard.action.retrySitePath"),
    refresh: i18n.t("dashboard.action.refresh"),
    retry: i18n.t("dashboard.action.retry"),
    dismiss: i18n.t("dashboard.action.dismiss"),
  }));
  const updateText = $derived.by(() => ({
    translationRouteRequested: i18n.t("dashboard.update.translationRouteRequested"),
    siteSwitchRequested: i18n.t("dashboard.update.siteSwitchRequested"),
    analysisRefreshed: i18n.t("dashboard.update.analysisRefreshed"),
    sitePathRetried: i18n.t("dashboard.update.sitePathRetried"),
    latestSwitchRetried: i18n.t("dashboard.update.latestSwitchRetried"),
    noticeDismissed: i18n.t("dashboard.update.noticeDismissed"),
  }));
  const staticText = $derived.by(() => ({
    pageTitle: i18n.t("dashboard.page.title"),
    pageDescription: i18n.t("dashboard.page.description"),
    loadingBadge: i18n.t("dashboard.loading.badge"),
    loadingTitle: i18n.t("dashboard.loading.title"),
    loadingCopy: i18n.t("dashboard.loading.copy"),
    siteNone: i18n.t("dashboard.site.none"),
    timeNotCheckedTitle: i18n.t("dashboard.time.notCheckedTitle"),
    timeNotChecked: i18n.t("dashboard.time.notChecked"),
    timeJustNow: i18n.t("dashboard.time.justNow"),
    languageUnknown: i18n.t("language.unknown"),
    languageAuto: i18n.t("language.auto"),
    heroEmptyTitle: i18n.t("dashboard.hero.empty.title"),
    heroAttentionTitle: i18n.t("dashboard.hero.attention.title"),
    heroReadyTitle: i18n.t("dashboard.hero.ready.title"),
    heroEmptyCopy: i18n.t("dashboard.hero.empty.copy"),
    heroNativeCopy: i18n.t("dashboard.hero.native.copy"),
    heroTranslationCopy: i18n.t("dashboard.hero.translation.copy"),
    statusIdle: i18n.t("dashboard.status.idle"),
    statusNeedsSetup: i18n.t("dashboard.status.needsSetup"),
    statusReady: i18n.t("dashboard.status.ready"),
    routeNoActivePage: i18n.t("dashboard.route.noActivePage"),
    routeSiteLanguage: i18n.t("dashboard.route.siteLanguage"),
    routeLocalTranslation: i18n.t("dashboard.route.localTranslation"),
    routeLocalReading: i18n.t("dashboard.route.localReading"),
    cardCurrentSite: i18n.t("dashboard.card.currentSite"),
    cardLanguageRoute: i18n.t("dashboard.card.languageRoute"),
    cardTranslationEngine: i18n.t("dashboard.card.translationEngine"),
    cardReadingPreferences: i18n.t("dashboard.card.readingPreferences"),
    cardSitePathFound: i18n.t("dashboard.card.sitePathFound"),
    cardNoSitePath: i18n.t("dashboard.card.noSitePath"),
    cardSiteLanguageFirst: i18n.t("dashboard.card.siteLanguageFirst"),
    cardTranslationFirst: i18n.t("dashboard.card.translationFirst"),
    cardBrowserAssistAvailable: i18n.t("dashboard.card.browserAssistAvailable"),
    cardBrowserAssistLimited: i18n.t("dashboard.card.browserAssistLimited"),
    cardAutoSwitchEnabled: i18n.t("dashboard.card.autoSwitchEnabled"),
    cardManualConfirmation: i18n.t("dashboard.card.manualConfirmation"),
    factCurrentSite: i18n.t("dashboard.fact.currentSite"),
    factPageLanguage: i18n.t("dashboard.fact.pageLanguage"),
    factTargetLanguage: i18n.t("dashboard.fact.targetLanguage"),
    factCurrentStrategy: i18n.t("dashboard.fact.currentStrategy"),
    summaryAria: i18n.t("dashboard.summary.aria"),
    diagnosticsNoIssues: i18n.t("dashboard.diagnostics.noIssues"),
    diagnosticsOneIssue: i18n.t("dashboard.diagnostics.oneIssue"),
    diagnosticsClear: i18n.t("dashboard.diagnostics.clear"),
    diagnosticsAttention: i18n.t("dashboard.diagnostics.attention"),
    diagnosticsClean: i18n.t("dashboard.diagnostics.clean"),
    noticeRetrySwitch: i18n.t("dashboard.notice.retrySwitch"),
    noticeOpenSettings: i18n.t("dashboard.notice.openSettings"),
    noticeDismiss: i18n.t("dashboard.notice.dismiss"),
  }));
  const relativeTimeFormat = $derived.by(() =>
    typeof Intl !== "undefined" && "RelativeTimeFormat" in Intl
      ? new Intl.RelativeTimeFormat(i18n.locale, { numeric: "auto" })
      : null,
  );
  const overviewCards = $derived(summary ? buildOverviewCards(summary) : []);
  const readyTone = $derived(summary ? getReadyTone(summary) : "neutral");
  const dashboardStatusLabel = $derived(summary ? getDashboardStatusLabel(summary) : "");
  const currentSiteLabel = $derived(
    summary
      ? summary.emptyState
        ? staticText.siteNone
        : getCurrentSiteLabel(summary.topBar.targetUrl)
      : "",
  );
  const targetLanguageLabel = $derived(
    summary ? getLanguageLabel(summary.settings.defaultTargetLanguage) : "",
  );
  const heroTitle = $derived(summary ? getHeroTitle(summary) : "");
  const heroCopy = $derived(summary ? getHeroCopy(summary) : "");
  const routeSummary = $derived(summary ? getRouteSummary(summary) : "");
  const pageLanguageLabel = $derived(summary ? getPageLanguageLabel(summary) : "");
  const strategyLabel = $derived(summary ? getStrategyLabel(summary) : "");
  const primaryActionLabel = $derived(summary ? getPrimaryActionLabel(summary) : "");
  const generatedAtTitle = $derived(summary ? formatTime(summary.generatedAt) : "");
  const generatedAtRelativeTime = $derived(
    summary ? formatRelativeTime(summary.generatedAt) : "",
  );

  function formatTime(value?: string): string {
    if (!value) {
      return staticText.timeNotCheckedTitle;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString(i18n.locale);
  }

  function formatRelativeTime(value?: string): string {
    if (!value) {
      return staticText.timeNotChecked;
    }

    const date = new Date(value);
    const diffMs = date.getTime() - Date.now();
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    const absDiffMs = Math.abs(diffMs);
    if (absDiffMs < 45_000) {
      return staticText.timeJustNow;
    }

    if (absDiffMs < 3_600_000) {
      return formatRelativeUnit(diffMs / 60_000, "minute");
    }

    if (absDiffMs < 86_400_000) {
      return formatRelativeUnit(diffMs / 3_600_000, "hour");
    }

    return formatRelativeUnit(diffMs / 86_400_000, "day");
  }

  function formatRelativeUnit(value: number, unit: Intl.RelativeTimeFormatUnit): string {
    const rounded = Math.round(value);
    if (relativeTimeFormat) {
      return relativeTimeFormat.format(rounded, unit);
    }

    return rounded < 0
      ? i18n.t("dashboard.time.ago", { value: Math.abs(rounded), unit })
      : i18n.t("dashboard.time.in", { value: rounded, unit });
  }

  function getLanguageLabel(code: string): string {
    if (!code) {
      return staticText.languageUnknown;
    }

    if (code === "auto") {
      return staticText.languageAuto;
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

  function getProvider(nextSummary: DashboardSummary, providerId: DashboardProvider["id"]) {
    return nextSummary.providerSummary.providers.find((provider) => provider.id === providerId);
  }

  function getProviderStateLabel(provider?: DashboardProvider): string {
    if (!provider) {
      return getProviderStatusLabel("unavailable", i18n);
    }

    return getProviderStatusLabel(provider.state, i18n);
  }

  function getCurrentSiteLabel(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (error: unknown) {
      reportSuppressedError("dashboard-page", "Failed to parse current site URL.", error, { url });
      return staticText.siteNone;
    }
  }

  function getReadyTone(nextSummary: DashboardSummary): "neutral" | "accent" | "success" | "warning" {
    if (!nextSummary.emptyState && nextSummary.notices.length === 0) {
      return "success";
    }

    return nextSummary.emptyState ? "neutral" : "warning";
  }

  function getHeroTitle(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return staticText.heroEmptyTitle;
    }

    if (nextSummary.notices.length > 0) {
      return staticText.heroAttentionTitle;
    }

    return staticText.heroReadyTitle;
  }

  function getHeroCopy(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return staticText.heroEmptyCopy;
    }

    if (nextSummary.settings.nativeFirst) {
      return staticText.heroNativeCopy;
    }

    return staticText.heroTranslationCopy;
  }

  function getDashboardStatusLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return staticText.statusIdle;
    }

    if (nextSummary.notices.length > 0) {
      return staticText.statusNeedsSetup;
    }

    return staticText.statusReady;
  }

  function getRecommendedAction(nextSummary: DashboardSummary): DashboardQuickAction | undefined {
    return nextSummary.quickActions.recommended[0] ?? nextSummary.quickActions.all.find((entry) => !entry.active);
  }

  function getRouteSummary(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return staticText.routeNoActivePage;
    }

    const routePrefix = nextSummary.settings.nativeFirst
      ? staticText.routeSiteLanguage
      : nextSummary.providerSummary.selectedFallbackProvider;
    const routeTarget =
      getRecommendedAction(nextSummary)?.mode === "translation"
        ? staticText.routeLocalTranslation
        : staticText.routeLocalReading;

    return `${routePrefix} -> ${routeTarget}`;
  }

  function getPageLanguageLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return staticText.languageUnknown;
    }

    return getLanguageLabel(
      nextSummary.pageSummary.currentLanguage || nextSummary.pageSummary.pageLanguage,
    );
  }

  function getStrategyLabel(nextSummary: DashboardSummary): string {
    return nextSummary.settings.nativeFirst
      ? staticText.cardSiteLanguageFirst
      : staticText.cardTranslationFirst;
  }

  function getPrimaryActionLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return actionText.setupEngine;
    }

    if (nextSummary.notices.length > 0) {
      return actionText.fixIssue;
    }

    const action = getRecommendedAction(nextSummary);
    if (action?.mode === "translation") {
      return actionText.translateLocally;
    }

    return i18n.t("dashboard.action.switchTo", {
      language: getLanguageLabel(nextSummary.settings.defaultTargetLanguage),
    });
  }

  async function runPrimaryAction(nextSummary: DashboardSummary) {
    if (nextSummary.emptyState) {
      navigate("settings");
      return;
    }

    const notice = nextSummary.notices[0];
    if (notice) {
      const action = notice.actions.includes("open-settings")
        ? "open-settings"
        : notice.actions[0];
      if (action) {
        await handleNoticeAction(notice, action);
      }
      return;
    }

    const action = getRecommendedAction(nextSummary);
    if (action?.code) {
      await runAction(
        action.mode === "translation"
          ? actionText.translateLocally
          : i18n.t("dashboard.action.switchTo", {
              language: getLanguageLabel(action.code),
            }),
        () => runQuickLanguageAction(action.code),
        action.mode === "translation"
          ? updateText.translationRouteRequested
          : updateText.siteSwitchRequested,
      );
      return;
    }

    await runAction(
      actionText.refresh,
      () => refreshCurrentPageAnalysis(),
      updateText.analysisRefreshed,
    );
  }

  function getSwitcherLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return staticText.siteNone;
    }

    return nextSummary.pageSummary.supportedLanguages.some((language) => language.available)
      ? staticText.cardSitePathFound
      : staticText.cardNoSitePath;
  }

  function buildOverviewCards(nextSummary: DashboardSummary): OverviewCard[] {
    const ollamaProvider = getProvider(nextSummary, "ollama");
    const browserProvider = getProvider(nextSummary, "browser-built-in-translation");

    return [
      {
        title: staticText.cardCurrentSite,
        primary: getCurrentSiteLabel(nextSummary.topBar.targetUrl),
        secondary: nextSummary.emptyState ? staticText.siteNone : getSwitcherLabel(nextSummary),
        tone: getReadyTone(nextSummary),
      },
      {
        title: staticText.cardLanguageRoute,
        primary: nextSummary.settings.nativeFirst
          ? staticText.cardSiteLanguageFirst
          : staticText.cardTranslationFirst,
        secondary: i18n.t("dashboard.card.translationBackup", {
          provider: nextSummary.providerSummary.selectedFallbackProvider,
        }),
        tone: nextSummary.settings.nativeFirst ? "success" : "accent",
      },
      {
        title: staticText.cardTranslationEngine,
        primary: i18n.t("dashboard.card.localProvider", {
          state: getProviderStateLabel(ollamaProvider),
        }),
        secondary: browserProvider?.state === "ready"
          ? staticText.cardBrowserAssistAvailable
          : staticText.cardBrowserAssistLimited,
        tone: ollamaProvider?.state === "ready" ? "success" : "neutral",
      },
      {
        title: staticText.cardReadingPreferences,
        primary: i18n.t("dashboard.card.target", {
          language: getLanguageLabel(nextSummary.settings.defaultTargetLanguage),
        }),
        secondary: nextSummary.settings.autoSwitchToDefaultLanguage
          ? staticText.cardAutoSwitchEnabled
          : staticText.cardManualConfirmation,
        tone: "neutral",
      },
    ];
  }

  function getDiagnosticsTitle(nextSummary: DashboardSummary): string {
    const issueCount = nextSummary.notices.length;
    if (issueCount === 0) {
      return staticText.diagnosticsNoIssues;
    }

    return issueCount === 1
      ? staticText.diagnosticsOneIssue
      : i18n.t("dashboard.diagnostics.manyIssues", { count: issueCount });
  }

  function getDiagnosticsTone(nextSummary: DashboardSummary) {
    return nextSummary.notices.length === 0 ? "success" : "warning";
  }

  function getNoticeActionLabel(action: NoticeAction): string {
    switch (action) {
      case "retry-switch":
        return staticText.noticeRetrySwitch;
      case "open-settings":
        return staticText.noticeOpenSettings;
      case "dismiss":
        return staticText.noticeDismiss;
    }
  }

  function getCardClasses(tone: OverviewCard["tone"]): string {
    return tone;
  }

  function createRetryAction(retry: () => void | Promise<void>): AlertAction {
    return {
      label: i18n.t("alert.action.retry"),
      onClick: retry,
      disabled: Boolean(pendingAction),
    };
  }

  function createDiagnosticsAction(): AlertAction {
    return {
      label: i18n.t("alert.action.viewDiagnostics"),
      onClick: () =>
        document.getElementById("dashboard-diagnostics")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
    };
  }

  function createSuccessNotice(description: string): AlertMessage {
    return {
      variant: "success",
      title: i18n.t("alert.success.title"),
      description,
      dismissible: true,
    };
  }

  function createErrorNotice(
    error: unknown,
    retry: () => void | Promise<void>,
  ): AlertMessage {
    return {
      ...formatRuntimeError(error, i18n),
      actions: [createRetryAction(retry), createDiagnosticsAction()],
    };
  }

  async function loadSummary(forceFresh = false) {
    summary = await getDashboardSummary({ forceFresh });
  }

  function refreshSummary(forceFresh = false): Promise<void> {
    return untrack(() => loadSummary(forceFresh));
  }

  async function runAction(
    label: string,
    action: () => Promise<DashboardSummary>,
    successMessage?: string,
  ) {
    pendingAction = label;
    updateNotice = null;

    try {
      summary = await action();
      updateNotice = createSuccessNotice(
        successMessage ?? i18n.t("dashboard.update.generic", { label }),
      );
    } catch (error) {
      updateNotice = createErrorNotice(error, () => runAction(label, action, successMessage));
      summary = await getDashboardSummary();
    } finally {
      pendingAction = "";
    }
  }

  async function handleNoticeAction(notice: DashboardNotice, action: NoticeAction) {
    if (action === "retry-switch") {
      await runAction(
        actionText.retry,
        () => rerunNativeSwitchTest(),
        updateText.latestSwitchRetried,
      );
      return;
    }

    if (action === "open-settings") {
      navigate("settings");
      return;
    }

    await runAction(
      actionText.dismiss,
      () => dismissDashboardNotice(notice.id),
      updateText.noticeDismissed,
    );
  }

  $effect(() => {
    void refreshSummary(true);

    let interval: number | null = null;

    const shouldPoll = () =>
      document.visibilityState === "visible" && document.hasFocus();

    const startPolling = () => {
      if (interval !== null || !shouldPoll()) {
        return;
      }

      interval = window.setInterval(() => {
        void refreshSummary();
      }, REFRESH_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (interval === null) {
        return;
      }

      window.clearInterval(interval);
      interval = null;
    };

    const refreshAndStartPolling = () => {
      void refreshSummary();
      startPolling();
    };

    const handleFocus = () => {
      refreshAndStartPolling();
    };

    const handleVisibilityChange = () => {
      if (shouldPoll()) {
        refreshAndStartPolling();
        return;
      }

      stopPolling();
    };

    startPolling();
    window.addEventListener("focus", handleFocus);
    window.addEventListener("blur", stopPolling);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const unwatchSettings = STORAGE_ITEMS.settings.watch((newValue) => {
      if (newValue) {
        void refreshSummary(true);
      }
    });

    const stopTabSync = registerDashboardTabSync(refreshSummary);

    return () => {
      stopPolling();
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("blur", stopPolling);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      unwatchSettings();
      stopTabSync();
    };
  });
</script>

{#snippet diagnosticsCard(nextSummary: DashboardSummary)}
  <section class="diagnostics-card" id="dashboard-diagnostics">
    <div>
      <div class="diagnostics-card-title-row">
        <h2>{getDiagnosticsTitle(nextSummary)}</h2>
        <StatusBadge
          label={nextSummary.notices.length === 0
            ? staticText.diagnosticsClear
            : staticText.diagnosticsAttention}
          tone={getDiagnosticsTone(nextSummary)}
        />
      </div>
      <p title={generatedAtTitle}>
        {i18n.t("dashboard.diagnostics.versionLastChecked", {
          version: appConfig.version,
          time: generatedAtRelativeTime,
        })}
      </p>
    </div>

    {#if nextSummary.notices[0]}
      {@const activeNotice = nextSummary.notices[0]}
      <div class="diagnostics-card-issue">
        <div>
          <p>{activeNotice.title}</p>
          <span>{activeNotice.detail}</span>
        </div>
        <div class="diagnostics-card-actions">
          {#each activeNotice.actions as action (action)}
            <button
              class="ghost-button"
              type="button"
              disabled={Boolean(pendingAction)}
              onclick={() => handleNoticeAction(activeNotice, action)}
            >
              {getNoticeActionLabel(action)}
            </button>
          {/each}
        </div>
      </div>
    {:else}
      <p class="diagnostics-card-copy">{staticText.diagnosticsClean}</p>
    {/if}
  </section>
{/snippet}

<PageHeader
  title={staticText.pageTitle}
  description={staticText.pageDescription}
/>

{#if !summary}
  <section class="current-page-hero">
    <div class="current-page-hero-main">
      <StatusBadge label={staticText.loadingBadge} tone="accent" />
      <h2>{staticText.loadingTitle}</h2>
      <p>
        {staticText.loadingCopy}
      </p>
    </div>
  </section>
{:else}
  <section class="current-page-hero">
    <div class="current-page-hero-main">
      <div class="current-page-hero-meta">
        <StatusBadge label={dashboardStatusLabel} tone={readyTone} />
        <span>{currentSiteLabel}</span>
      </div>

      <div>
        <h2>{heroTitle}</h2>
        <p>{heroCopy}</p>
      </div>

      <div class="current-page-route">
        <span>{routeSummary}</span>
        <strong>
          {pageLanguageLabel} -> {targetLanguageLabel}
        </strong>
      </div>

      <div class="current-page-facts" aria-label={i18n.t("dashboard.fact.aria")}>
        <div>
          <span>{staticText.factCurrentSite}</span>
          <strong>{currentSiteLabel}</strong>
        </div>
        <div>
          <span>{staticText.factPageLanguage}</span>
          <strong>{pageLanguageLabel}</strong>
        </div>
        <div>
          <span>{staticText.factTargetLanguage}</span>
          <strong>{targetLanguageLabel}</strong>
        </div>
        <div>
          <span>{staticText.factCurrentStrategy}</span>
          <strong>{strategyLabel}</strong>
        </div>
      </div>
    </div>

    <div class="current-page-hero-actions">
      <button
        class="primary-button"
        type="button"
        disabled={Boolean(pendingAction)}
        onclick={() => summary && runPrimaryAction(summary)}
      >
        {primaryActionLabel}
      </button>

      {#if !summary.emptyState}
        <button
          class="secondary-button"
          type="button"
          disabled={pendingAction === actionText.retry}
          onclick={() =>
            runAction(
              actionText.retry,
              () => rerunNativeSwitchTest(),
              updateText.sitePathRetried,
            )}
        >
          {actionText.retrySitePath}
        </button>
      {/if}

      <button
        class="secondary-button"
        type="button"
        disabled={pendingAction === actionText.refresh}
        onclick={() =>
          runAction(
            actionText.refresh,
            () => refreshCurrentPageAnalysis(),
            updateText.analysisRefreshed,
          )}
      >
        <RefreshCw class={`size-4 ${pendingAction === actionText.refresh ? "animate-spin" : ""}`} />
        {actionText.refresh}
      </button>
    </div>
  </section>

  {#if updateNotice}
    <ErrorBanner
      variant={updateNotice.variant}
      title={updateNotice.title}
      description={updateNotice.description}
      actions={updateNotice.actions}
      dismissible={updateNotice.dismissible}
      dismissLabel={i18n.t("alert.dismiss")}
      onDismiss={() => (updateNotice = null)}
    />
  {/if}

  <section class="dashboard-summary-grid" aria-label={staticText.summaryAria}>
    {#each overviewCards as card (card.title)}
      <article class="dashboard-summary-card" data-tone={getCardClasses(card.tone)}>
        <p class="dashboard-summary-card-label">{card.title}</p>
        <p class="dashboard-summary-card-primary">{card.primary}</p>
        <p class="dashboard-summary-card-secondary">{card.secondary}</p>
      </article>
    {/each}
  </section>

  {#if summary.notices.length > 0}
    {@render diagnosticsCard(summary)}
    <TranslationPerformancePanel value={summary.translationPerformance} {i18n} />
  {:else}
    <TranslationPerformancePanel value={summary.translationPerformance} {i18n} />
    {@render diagnosticsCard(summary)}
  {/if}
{/if}
