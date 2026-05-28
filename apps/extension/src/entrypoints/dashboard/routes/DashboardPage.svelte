<script lang="ts">
  import { onMount } from "svelte";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import appConfig from "~/app.config";
  import { reportSuppressedError } from "~/lib/support/shared/errors";
  import { COMMON_LANGUAGE_OPTIONS } from "../lib/app-settings-summary";
  import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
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

  interface Props {
    navigate: (route: DashboardPageRoute) => void;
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
  const languageDisplayNames =
    typeof Intl !== "undefined" && "DisplayNames" in Intl
      ? new Intl.DisplayNames(undefined, { type: "language" })
      : null;
  const relativeTimeFormat =
    typeof Intl !== "undefined" && "RelativeTimeFormat" in Intl
      ? new Intl.RelativeTimeFormat(undefined, { numeric: "auto" })
      : null;

  let { navigate }: Props = $props();
  let summary = $state<DashboardSummary | null>(null);
  let pendingAction = $state("");
  let updateMessage = $state("");

  function formatTime(value?: string): string {
    if (!value) {
      return "Not checked yet";
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  function formatRelativeTime(value?: string): string {
    if (!value) {
      return "not checked yet";
    }

    const date = new Date(value);
    const diffMs = date.getTime() - Date.now();
    if (Number.isNaN(date.getTime())) {
      return value;
    }

    const absDiffMs = Math.abs(diffMs);
    if (absDiffMs < 45_000) {
      return "just now";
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

    return rounded < 0 ? `${Math.abs(rounded)} ${unit}s ago` : `in ${rounded} ${unit}s`;
  }

  function getLanguageLabel(code: string): string {
    if (!code) {
      return "Unknown";
    }

    if (code === "auto") {
      return "Auto";
    }

    const commonOption = COMMON_LANGUAGE_OPTIONS.find((option) => option.code === code);
    if (commonOption) {
      return commonOption.label;
    }

    try {
      return languageDisplayNames?.of(code.replace(/_/g, "-")) ?? code.toUpperCase();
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
      return "Unavailable";
    }

    switch (provider.state) {
      case "ready":
        return "Connected";
      case "checking":
        return "Checking";
      case "initializing":
        return "Initializing";
      case "warming-up":
        return "Warming up";
      case "unsupported":
        return "Unsupported";
      case "not-installed":
        return "Not installed";
      case "offline":
        return "Offline";
      case "error":
        return "Error";
      default:
        return provider.state.replace(/-/g, " ");
    }
  }

  function getCurrentSiteLabel(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (error: unknown) {
      reportSuppressedError("dashboard-page", "Failed to parse current site URL.", error, { url });
      return "No active site";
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
      return "Open a page to begin";
    }

    if (nextSummary.notices.length > 0) {
      return "Setup needs attention";
    }

    return "Ready to read this page";
  }

  function getHeroCopy(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return "Open a page with language controls and VernaPath will check whether it can switch language directly.";
    }

    if (nextSummary.settings.nativeFirst) {
      return "Use site language when available. Translate locally only when needed.";
    }

    return "Site language lookup is off. VernaPath will use your saved translation setup when needed.";
  }

  function getDashboardStatusLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return "Idle";
    }

    if (nextSummary.notices.length > 0) {
      return "Needs setup";
    }

    return "Ready";
  }

  function getRecommendedAction(nextSummary: DashboardSummary): DashboardQuickAction | undefined {
    return nextSummary.quickActions.recommended[0] ?? nextSummary.quickActions.all.find((entry) => !entry.active);
  }

  function getRouteSummary(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return "No active page";
    }

    const routePrefix = nextSummary.settings.nativeFirst
      ? "Site language"
      : nextSummary.providerSummary.selectedFallbackProvider;
    const routeTarget =
      getRecommendedAction(nextSummary)?.mode === "translation"
        ? "Local translation"
        : "Local reading";

    return `${routePrefix} -> ${routeTarget}`;
  }

  function getPrimaryActionLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return "Set up engine";
    }

    if (nextSummary.notices.length > 0) {
      return "Fix issue";
    }

    const action = getRecommendedAction(nextSummary);
    if (action?.mode === "translation") {
      return "Translate locally";
    }

    return `Switch to ${getLanguageLabel(nextSummary.settings.defaultTargetLanguage)}`;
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
        action.mode === "translation" ? "Translate" : "Switch",
        () => runQuickLanguageAction(action.code),
        action.mode === "translation"
          ? "Local translation route requested."
          : "Site language switch requested.",
      );
      return;
    }

    await runAction("Refresh", () => refreshCurrentPageAnalysis(), "Current page analysis refreshed.");
  }

  function getSwitcherLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return "No page selected";
    }

    return nextSummary.pageSummary.supportedLanguages.some((language) => language.available)
      ? "Site language path found"
      : "No site language path";
  }

  function buildOverviewCards(nextSummary: DashboardSummary): OverviewCard[] {
    const ollamaProvider = getProvider(nextSummary, "ollama");
    const browserProvider = getProvider(nextSummary, "browser-built-in-translation");

    return [
      {
        title: "Current site",
        primary: getCurrentSiteLabel(nextSummary.topBar.targetUrl),
        secondary: nextSummary.emptyState ? "No active site" : getSwitcherLabel(nextSummary),
        tone: getReadyTone(nextSummary),
      },
      {
        title: "Language route",
        primary: nextSummary.settings.nativeFirst ? "Site language first" : "Translation first",
        secondary: `Translation backup: ${nextSummary.providerSummary.selectedFallbackProvider}`,
        tone: nextSummary.settings.nativeFirst ? "success" : "accent",
      },
      {
        title: "Translation engine",
        primary: `Local ${getProviderStateLabel(ollamaProvider)}`,
        secondary: browserProvider?.state === "ready" ? "Browser assist available" : "Browser assist limited",
        tone: ollamaProvider?.state === "ready" ? "success" : "neutral",
      },
      {
        title: "Reading preferences",
        primary: `Target: ${getLanguageLabel(nextSummary.settings.defaultTargetLanguage)}`,
        secondary: nextSummary.settings.autoSwitchToDefaultLanguage ? "Auto switch enabled" : "Manual confirmation",
        tone: "neutral",
      },
    ];
  }

  function getDiagnosticsTitle(nextSummary: DashboardSummary): string {
    const issueCount = nextSummary.notices.length;
    if (issueCount === 0) {
      return "No issues";
    }

    return issueCount === 1 ? "1 issue needs attention" : `${issueCount} issues need attention`;
  }

  function getNoticeActionLabel(action: NoticeAction): string {
    switch (action) {
      case "retry-switch":
        return "Retry switch";
      case "open-settings":
        return "Open settings";
      case "dismiss":
        return "Dismiss";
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
      updateMessage = successMessage ?? `${label} updated.`;
    } catch (error) {
      updateMessage = error instanceof Error ? error.message : "Something went wrong.";
      summary = await getDashboardSummary();
    } finally {
      pendingAction = "";
    }
  }

  async function handleNoticeAction(notice: DashboardNotice, action: NoticeAction) {
    if (action === "retry-switch") {
      await runAction("Retry", () => rerunNativeSwitchTest(), "Latest switch path retried.");
      return;
    }

    if (action === "open-settings") {
      navigate("settings");
      return;
    }

    await runAction("Dismiss", () => dismissDashboardNotice(notice.id), "Notice dismissed.");
  }

  onMount(() => {
    void loadSummary(true);

    const interval = window.setInterval(() => {
      void loadSummary();
    }, REFRESH_INTERVAL_MS);

    const handleFocus = () => {
      void loadSummary();
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  });
</script>

<PageHeader
  title="Dashboard"
  description="Current page language status and translation readiness."
/>

{#if !summary}
  <section class="current-page-hero">
    <div class="current-page-hero-main">
      <StatusBadge label="Loading" tone="accent" />
      <h2>Preparing dashboard status</h2>
      <p>
        Reading the selected page, site language options, local translation readiness, and language defaults.
      </p>
    </div>
  </section>
{:else}
  <section class="current-page-hero">
    <div class="current-page-hero-main">
      <div class="current-page-hero-meta">
        <StatusBadge label={getDashboardStatusLabel(summary)} tone={getReadyTone(summary)} />
        <span>{summary.emptyState ? "No active site" : getCurrentSiteLabel(summary.topBar.targetUrl)}</span>
      </div>

      <div>
        <h2>{getHeroTitle(summary)}</h2>
        <p>{getHeroCopy(summary)}</p>
      </div>

      <div class="current-page-route">
        <span>{getRouteSummary(summary)}</span>
        <strong>
          {summary.pageSummary.currentLanguage} -> {getLanguageLabel(summary.settings.defaultTargetLanguage)}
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
        {getPrimaryActionLabel(summary)}
      </button>

      <button
        class="secondary-button"
        type="button"
        disabled={pendingAction === "Retry" || Boolean(summary.emptyState)}
        onclick={() =>
          runAction(
            "Retry",
            () => rerunNativeSwitchTest(),
            "Site language path retried for the current page.",
          )}
      >
        Retry site language path
      </button>

      <button
        class="secondary-button"
        type="button"
        disabled={pendingAction === "Refresh"}
        onclick={() =>
          runAction(
            "Refresh",
            () => refreshCurrentPageAnalysis(),
            "Current page analysis refreshed.",
          )}
      >
        <RefreshCw class={`size-4 ${pendingAction === "Refresh" ? "animate-spin" : ""}`} />
        Refresh
      </button>
    </div>
  </section>

  {#if updateMessage}
    <div class="workspace-banner workspace-banner-accent">
      {updateMessage}
    </div>
  {/if}

  <section class="dashboard-summary-grid" aria-label="Dashboard summary">
    {#each buildOverviewCards(summary) as card (card.title)}
      <article class="dashboard-summary-card" data-tone={getCardClasses(card.tone)}>
        <p class="dashboard-summary-card-label">{card.title}</p>
        <p class="dashboard-summary-card-primary">{card.primary}</p>
        <p class="dashboard-summary-card-secondary">{card.secondary}</p>
      </article>
    {/each}
  </section>

  <section class="diagnostics-card">
    <div>
      <div class="diagnostics-card-title-row">
        <h2>{getDiagnosticsTitle(summary)}</h2>
        <StatusBadge
          label={summary.notices.length === 0 ? "Clear" : "Attention"}
          tone={summary.notices.length === 0 ? "success" : "warning"}
        />
      </div>
      <p title={formatTime(summary.generatedAt)}>
        Version {appConfig.version} · Last checked {formatRelativeTime(summary.generatedAt)}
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
      <p class="diagnostics-card-copy">Dashboard signals look clean. No setup issue is blocking this page.</p>
    {/if}
  </section>
{/if}
