<script lang="ts">
  import { onMount } from "svelte";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import appConfig from "~/app.config";
  import { reportSuppressedError } from "~/lib/support/shared/errors";
  import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
  import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../lib/dashboard-i18n";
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
  let updateMessage = $state("");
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
        ? i18n.t("dashboard.site.none")
        : getCurrentSiteLabel(summary.topBar.targetUrl)
      : "",
  );
  const targetLanguageLabel = $derived(
    summary ? getLanguageLabel(summary.settings.defaultTargetLanguage) : "",
  );
  const heroTitle = $derived(summary ? getHeroTitle(summary) : "");
  const heroCopy = $derived(summary ? getHeroCopy(summary) : "");
  const routeSummary = $derived(summary ? getRouteSummary(summary) : "");
  const primaryActionLabel = $derived(summary ? getPrimaryActionLabel(summary) : "");
  const generatedAtTitle = $derived(summary ? formatTime(summary.generatedAt) : "");
  const generatedAtRelativeTime = $derived(
    summary ? formatRelativeTime(summary.generatedAt) : "",
  );

  function formatTime(value?: string): string {
    if (!value) {
      return i18n.t("dashboard.time.notCheckedTitle");
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString(i18n.locale);
  }

  function formatRelativeTime(value?: string): string {
    if (!value) {
      return i18n.t("dashboard.time.notChecked");
    }

    const date = new Date(value);
    const diffMs = date.getTime() - Date.now();
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    const absDiffMs = Math.abs(diffMs);
    if (absDiffMs < 45_000) {
      return i18n.t("dashboard.time.justNow");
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

  function getProvider(nextSummary: DashboardSummary, providerId: DashboardProvider["id"]) {
    return nextSummary.providerSummary.providers.find((provider) => provider.id === providerId);
  }

  function getProviderStateLabel(provider?: DashboardProvider): string {
    if (!provider) {
      return i18n.t("provider.state.unavailable");
    }

    switch (provider.state) {
      case "ready":
        return i18n.t("provider.state.connected");
      case "checking":
        return i18n.t("provider.state.checking");
      case "initializing":
        return i18n.t("provider.state.initializing");
      case "warming-up":
        return i18n.t("provider.state.warming-up");
      case "unsupported":
        return i18n.t("provider.state.unsupported");
      case "not-installed":
        return i18n.t("provider.state.not-installed");
      case "offline":
        return i18n.t("provider.state.offline");
      case "error":
        return i18n.t("provider.state.error");
      default:
        return provider.state.replace(/-/g, " ");
    }
  }

  function getCurrentSiteLabel(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (error: unknown) {
      reportSuppressedError("dashboard-page", "Failed to parse current site URL.", error, { url });
      return i18n.t("dashboard.site.none");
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
      return i18n.t("dashboard.hero.empty.title");
    }

    if (nextSummary.notices.length > 0) {
      return i18n.t("dashboard.hero.attention.title");
    }

    return i18n.t("dashboard.hero.ready.title");
  }

  function getHeroCopy(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return i18n.t("dashboard.hero.empty.copy");
    }

    if (nextSummary.settings.nativeFirst) {
      return i18n.t("dashboard.hero.native.copy");
    }

    return i18n.t("dashboard.hero.translation.copy");
  }

  function getDashboardStatusLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return i18n.t("dashboard.status.idle");
    }

    if (nextSummary.notices.length > 0) {
      return i18n.t("dashboard.status.needsSetup");
    }

    return i18n.t("dashboard.status.ready");
  }

  function getRecommendedAction(nextSummary: DashboardSummary): DashboardQuickAction | undefined {
    return nextSummary.quickActions.recommended[0] ?? nextSummary.quickActions.all.find((entry) => !entry.active);
  }

  function getRouteSummary(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return i18n.t("dashboard.route.noActivePage");
    }

    const routePrefix = nextSummary.settings.nativeFirst
      ? i18n.t("dashboard.route.siteLanguage")
      : nextSummary.providerSummary.selectedFallbackProvider;
    const routeTarget =
      getRecommendedAction(nextSummary)?.mode === "translation"
        ? i18n.t("dashboard.route.localTranslation")
        : i18n.t("dashboard.route.localReading");

    return `${routePrefix} -> ${routeTarget}`;
  }

  function getPrimaryActionLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return i18n.t("dashboard.action.setupEngine");
    }

    if (nextSummary.notices.length > 0) {
      return i18n.t("dashboard.action.fixIssue");
    }

    const action = getRecommendedAction(nextSummary);
    if (action?.mode === "translation") {
      return i18n.t("dashboard.action.translateLocally");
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
          ? i18n.t("dashboard.action.translateLocally")
          : i18n.t("dashboard.action.switchTo", {
              language: getLanguageLabel(action.code),
            }),
        () => runQuickLanguageAction(action.code),
        action.mode === "translation"
          ? i18n.t("dashboard.update.translationRouteRequested")
          : i18n.t("dashboard.update.siteSwitchRequested"),
      );
      return;
    }

    await runAction(
      i18n.t("dashboard.action.refresh"),
      () => refreshCurrentPageAnalysis(),
      i18n.t("dashboard.update.analysisRefreshed"),
    );
  }

  function getSwitcherLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return i18n.t("dashboard.site.none");
    }

    return nextSummary.pageSummary.supportedLanguages.some((language) => language.available)
      ? i18n.t("dashboard.card.sitePathFound")
      : i18n.t("dashboard.card.noSitePath");
  }

  function buildOverviewCards(nextSummary: DashboardSummary): OverviewCard[] {
    const ollamaProvider = getProvider(nextSummary, "ollama");
    const browserProvider = getProvider(nextSummary, "browser-built-in-translation");

    return [
      {
        title: i18n.t("dashboard.card.currentSite"),
        primary: getCurrentSiteLabel(nextSummary.topBar.targetUrl),
        secondary: nextSummary.emptyState ? i18n.t("dashboard.site.none") : getSwitcherLabel(nextSummary),
        tone: getReadyTone(nextSummary),
      },
      {
        title: i18n.t("dashboard.card.languageRoute"),
        primary: nextSummary.settings.nativeFirst
          ? i18n.t("dashboard.card.siteLanguageFirst")
          : i18n.t("dashboard.card.translationFirst"),
        secondary: i18n.t("dashboard.card.translationBackup", {
          provider: nextSummary.providerSummary.selectedFallbackProvider,
        }),
        tone: nextSummary.settings.nativeFirst ? "success" : "accent",
      },
      {
        title: i18n.t("dashboard.card.translationEngine"),
        primary: i18n.t("dashboard.card.localProvider", {
          state: getProviderStateLabel(ollamaProvider),
        }),
        secondary: browserProvider?.state === "ready"
          ? i18n.t("dashboard.card.browserAssistAvailable")
          : i18n.t("dashboard.card.browserAssistLimited"),
        tone: ollamaProvider?.state === "ready" ? "success" : "neutral",
      },
      {
        title: i18n.t("dashboard.card.readingPreferences"),
        primary: i18n.t("dashboard.card.target", {
          language: getLanguageLabel(nextSummary.settings.defaultTargetLanguage),
        }),
        secondary: nextSummary.settings.autoSwitchToDefaultLanguage
          ? i18n.t("dashboard.card.autoSwitchEnabled")
          : i18n.t("dashboard.card.manualConfirmation"),
        tone: "neutral",
      },
    ];
  }

  function getDiagnosticsTitle(nextSummary: DashboardSummary): string {
    const issueCount = nextSummary.notices.length;
    if (issueCount === 0) {
      return i18n.t("dashboard.diagnostics.noIssues");
    }

    return issueCount === 1
      ? i18n.t("dashboard.diagnostics.oneIssue")
      : i18n.t("dashboard.diagnostics.manyIssues", { count: issueCount });
  }

  function getNoticeActionLabel(action: NoticeAction): string {
    switch (action) {
      case "retry-switch":
        return i18n.t("dashboard.notice.retrySwitch");
      case "open-settings":
        return i18n.t("dashboard.notice.openSettings");
      case "dismiss":
        return i18n.t("dashboard.notice.dismiss");
    }
  }

  function getCardClasses(tone: OverviewCard["tone"]): string {
    return tone;
  }

  async function loadSummary(forceFresh = false) {
    summary = await getDashboardSummary({ forceFresh });
  }

  async function runAction(
    label: string,
    action: () => Promise<DashboardSummary>,
    successMessage?: string,
  ) {
    pendingAction = label;
    updateMessage = "";

    try {
      summary = await action();
      updateMessage = successMessage ?? i18n.t("dashboard.update.generic", { label });
    } catch (error) {
      updateMessage = error instanceof Error ? error.message : i18n.t("dashboard.error.generic");
      summary = await getDashboardSummary();
    } finally {
      pendingAction = "";
    }
  }

  async function handleNoticeAction(notice: DashboardNotice, action: NoticeAction) {
    if (action === "retry-switch") {
      await runAction(
        i18n.t("dashboard.action.retry"),
        () => rerunNativeSwitchTest(),
        i18n.t("dashboard.update.latestSwitchRetried"),
      );
      return;
    }

    if (action === "open-settings") {
      navigate("settings");
      return;
    }

    await runAction(
      i18n.t("dashboard.action.dismiss"),
      () => dismissDashboardNotice(notice.id),
      i18n.t("dashboard.update.noticeDismissed"),
    );
  }

  onMount(() => {
    void loadSummary(true);

    let interval: number | null = null;

    const shouldPoll = () =>
      document.visibilityState === "visible" && document.hasFocus();

    const startPolling = () => {
      if (interval !== null || !shouldPoll()) {
        return;
      }

      interval = window.setInterval(() => {
        void loadSummary();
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
      void loadSummary();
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

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName === "local" && STORAGE_KEYS.settings in changes) {
        void loadSummary(true);
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);
    const stopTabSync = registerDashboardTabSync(loadSummary);

    return () => {
      stopPolling();
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("blur", stopPolling);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      browser.storage.onChanged.removeListener(handleStorageChange);
      stopTabSync();
    };
  });
</script>

<PageHeader
  title={i18n.t("dashboard.page.title")}
  description={i18n.t("dashboard.page.description")}
/>

{#if !summary}
  <section class="current-page-hero">
    <div class="current-page-hero-main">
      <StatusBadge label={i18n.t("dashboard.loading.badge")} tone="accent" />
      <h2>{i18n.t("dashboard.loading.title")}</h2>
      <p>
        {i18n.t("dashboard.loading.copy")}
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
          {summary.pageSummary.currentLanguage} -> {targetLanguageLabel}
        </strong>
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

      <button
        class="secondary-button"
        type="button"
        disabled={pendingAction === i18n.t("dashboard.action.retry") || Boolean(summary.emptyState)}
        onclick={() =>
          runAction(
            i18n.t("dashboard.action.retry"),
            () => rerunNativeSwitchTest(),
            i18n.t("dashboard.update.sitePathRetried"),
          )}
      >
        {i18n.t("dashboard.action.retrySitePath")}
      </button>

      <button
        class="secondary-button"
        type="button"
        disabled={pendingAction === i18n.t("dashboard.action.refresh")}
        onclick={() =>
          runAction(
            i18n.t("dashboard.action.refresh"),
            () => refreshCurrentPageAnalysis(),
            i18n.t("dashboard.update.analysisRefreshed"),
          )}
      >
        <RefreshCw class={`size-4 ${pendingAction === i18n.t("dashboard.action.refresh") ? "animate-spin" : ""}`} />
        {i18n.t("dashboard.action.refresh")}
      </button>
    </div>
  </section>

  {#if updateMessage}
    <div class="workspace-banner workspace-banner-accent">
      {updateMessage}
    </div>
  {/if}

  <section class="dashboard-summary-grid" aria-label={i18n.t("dashboard.summary.aria")}>
    {#each overviewCards as card (card.title)}
      <article class="dashboard-summary-card" data-tone={getCardClasses(card.tone)}>
        <p class="dashboard-summary-card-label">{card.title}</p>
        <p class="dashboard-summary-card-primary">{card.primary}</p>
        <p class="dashboard-summary-card-secondary">{card.secondary}</p>
      </article>
    {/each}
  </section>

  <TranslationPerformancePanel value={summary.translationPerformance} {i18n} />

  <section class="diagnostics-card">
    <div>
      <div class="diagnostics-card-title-row">
        <h2>{getDiagnosticsTitle(summary)}</h2>
        <StatusBadge
          label={summary.notices.length === 0
            ? i18n.t("dashboard.diagnostics.clear")
            : i18n.t("dashboard.diagnostics.attention")}
          tone={summary.notices.length === 0 ? "success" : "warning"}
        />
      </div>
      <p title={generatedAtTitle}>
        {i18n.t("dashboard.diagnostics.versionLastChecked", {
          version: appConfig.version,
          time: generatedAtRelativeTime,
        })}
      </p>
    </div>

    {#if summary.notices[0]}
      {@const activeNotice = summary.notices[0]}
      <div class="diagnostics-card-issue">
        <div>
          <p>{activeNotice.title}</p>
          <span>{activeNotice.detail}</span>
        </div>
        <div class="diagnostics-card-actions">
          {#each activeNotice.actions as action (action)}
            <button
              class="secondary-button"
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
      <p class="diagnostics-card-copy">{i18n.t("dashboard.diagnostics.clean")}</p>
    {/if}
  </section>
{/if}
