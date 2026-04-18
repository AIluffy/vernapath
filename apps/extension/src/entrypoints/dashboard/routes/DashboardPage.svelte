<script lang="ts">
  import { onMount } from "svelte";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import appConfig from "~/app.config";
  import { COMMON_LANGUAGE_OPTIONS } from "~/lib/shared/app-settings-summary";
  import type { DashboardPageRoute } from "~/lib/browser/dashboard-page";
  import {
    dismissDashboardNotice,
    getDashboardSummary,
    refreshCurrentPageAnalysis,
    rerunNativeSwitchTest,
    switchToLiteMode,
    type DashboardNotice,
    type DashboardSummary,
  } from "~/lib/shared/dashboard-summary";
  import StatusBadge from "../components/StatusBadge.svelte";

  interface Props {
    navigate: (route: DashboardPageRoute) => void;
  }

  interface OverviewCard {
    title: string;
    primary: string;
    secondary: string;
    tone: "neutral" | "accent" | "success";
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
    } catch {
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

  function getProviderRouteLabel(providerId: string): string {
    switch (providerId) {
      case "ollama":
        return "Ollama";
      case "wasm-nmt":
        return "WASM";
      case "webllm":
        return "Web";
      case "mock":
        return "Mock";
      default:
        return providerId.replace(/-/g, " ");
    }
  }

  function getFallbackRoute(nextSummary: DashboardSummary): string {
    const configuredIds = [
      nextSummary.settings.preferredExecutionProvider,
      ...nextSummary.settings.executionProviderOrder,
    ].filter((value, index, collection) => collection.indexOf(value) === index);
    const activeIds = configuredIds
      .filter((providerId) => providerId !== "browser-built-in-translation")
      .filter((providerId) => {
        const provider = nextSummary.providerSummary.providers.find(
          (candidate) => candidate.id === providerId,
        );

        return Boolean(provider && provider.state !== "unsupported" && provider.state !== "not-installed");
      })
      .slice(0, 2);
    const routeLabels =
      activeIds.length > 0 ? activeIds : [nextSummary.settings.preferredExecutionProvider];
    const labels = nextSummary.settings.nativeFirst ? ["Native"] : [];

    labels.push(...routeLabels.map((providerId) => getProviderRouteLabel(providerId)));
    return labels.join(" → ");
  }

  function getCurrentSiteLabel(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "No active site";
    }
  }

  function getReadyTone(nextSummary: DashboardSummary): "neutral" | "accent" | "success" {
    if (!nextSummary.emptyState && nextSummary.notices.length === 0) {
      return "success";
    }

    return "accent";
  }

  function getHeroTitle(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return `${appConfig.shortName} is waiting`;
    }

    if (nextSummary.notices.length > 0) {
      return `${appConfig.shortName} needs attention`;
    }

    return `${appConfig.shortName} is ready`;
  }

  function getHeroCopy(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return "Open a page with language controls and the dashboard will switch from idle status to live site monitoring.";
    }

    if (nextSummary.settings.nativeFirst && nextSummary.settings.autoFallback) {
      return "Native-first switching is enabled, and local fallback is available.";
    }

    if (nextSummary.settings.nativeFirst) {
      return "Native-first switching is enabled, with fallback held in reserve until you allow it.";
    }

    return "Fallback routing is active for the current site, with native checks still visible for inspection.";
  }

  function getSwitcherLabel(nextSummary: DashboardSummary): string {
    if (nextSummary.emptyState) {
      return "No page selected";
    }

    return nextSummary.pageSummary.supportedLanguages.some((language) => language.available)
      ? "Switcher Active"
      : "Switcher Unavailable";
  }

  function getAttentionCard(nextSummary: DashboardSummary): OverviewCard {
    if (nextSummary.emptyState) {
      return {
        title: "Attention",
        primary: nextSummary.emptyState.title,
        secondary: nextSummary.emptyState.detail,
        tone: "accent",
      };
    }

    if (nextSummary.notices.length === 0) {
      return {
        title: "Attention",
        primary: "No issues",
        secondary: "Dashboard signals look clean.",
        tone: "success",
      };
    }

    return {
      title: "Attention",
      primary: nextSummary.notices[0].title,
      secondary: nextSummary.notices[0].detail,
      tone: "accent",
    };
  }

  function buildOverviewCards(nextSummary: DashboardSummary): OverviewCard[] {
    const ollamaProvider = getProvider(nextSummary, "ollama");
    const browserProvider = getProvider(nextSummary, "browser-built-in-translation");

    return [
      {
        title: "Plugin Status",
        primary: nextSummary.emptyState ? "Idle" : nextSummary.notices.length > 0 ? "Attention" : "Ready",
        secondary: nextSummary.settings.autoSwitchToDefaultLanguage ? "Enabled" : "Manual only",
        tone: getReadyTone(nextSummary),
      },
      {
        title: "Engines",
        primary: `Ollama ${getProviderStateLabel(ollamaProvider)}`,
        secondary: browserProvider?.state === "ready" ? "Browser OK" : "Browser Limited",
        tone: ollamaProvider?.state === "ready" ? "success" : "neutral",
      },
      {
        title: "Language Defaults",
        primary: `Target: ${getLanguageLabel(nextSummary.settings.defaultTargetLanguage)}`,
        secondary: `Source: ${getLanguageLabel(nextSummary.settings.sourceLanguage)}`,
        tone: "neutral",
      },
      {
        title: "Routing Strategy",
        primary: nextSummary.settings.nativeFirst ? "Native-first On" : "Native-first Off",
        secondary: nextSummary.settings.autoFallback ? "Fallback On" : "Fallback Manual",
        tone: nextSummary.settings.nativeFirst ? "success" : "accent",
      },
      {
        title: "Current Site",
        primary: getCurrentSiteLabel(nextSummary.topBar.targetUrl),
        secondary: getSwitcherLabel(nextSummary),
        tone: nextSummary.emptyState ? "neutral" : "success",
      },
      getAttentionCard(nextSummary),
    ];
  }

  function getNoticeActionLabel(action: NoticeAction): string {
    switch (action) {
      case "retry-switch":
        return "Retry switch";
      case "switch-lite":
        return "Use lite mode";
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

    if (action === "switch-lite") {
      await runAction("Lite mode", () => switchToLiteMode(), "Lite mode enabled.");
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

{#if !summary}
  <section class="workspace-hero">
    <div class="grid gap-6">
      <div class="flex flex-wrap items-center gap-3">
        <StatusBadge label="Loading" tone="accent" />
        <p class="eyebrow">Runtime snapshot</p>
      </div>
      <div class="space-y-3">
        <h2 class="text-3xl font-semibold tracking-tight text-foreground">Preparing dashboard status</h2>
        <p class="max-w-3xl text-sm leading-7 text-muted-foreground">
          Reading the selected page, routing state, local providers, and language defaults.
        </p>
      </div>
    </div>
  </section>
{:else}
  <section class="workspace-hero">
    <div class="grid gap-6">
      <div class="flex flex-wrap items-center gap-3">
        <StatusBadge
          label={summary.emptyState || summary.notices.length > 0 ? "Needs attention" : "Ready"}
          tone={getReadyTone(summary)}
        />
        <p class="eyebrow">
          {summary.emptyState ? "No active site" : getCurrentSiteLabel(summary.topBar.targetUrl)}
        </p>
        <span class="text-sm text-muted-foreground">
          {summary.emptyState ? "Open a site to start live monitoring." : getSwitcherLabel(summary)}
        </span>
      </div>

      <div class="grid gap-5">
        <div class="space-y-3">
          <h2 class="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            {getHeroTitle(summary)}
          </h2>
          <p class="max-w-3xl text-sm leading-7 text-muted-foreground">{getHeroCopy(summary)}</p>
        </div>

        <div class="flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted-foreground">
          <div class="flex items-center gap-2">
            <span class="uppercase tracking-[0.18em] text-muted-foreground">Default target</span>
            <strong class="text-foreground">
              {getLanguageLabel(summary.settings.defaultTargetLanguage)}
            </strong>
          </div>
          <div class="flex items-center gap-2">
            <span class="uppercase tracking-[0.18em] text-muted-foreground">Fallback</span>
            <strong class="text-foreground">{getFallbackRoute(summary)}</strong>
          </div>
        </div>

        {#if updateMessage}
          <div class="workspace-banner workspace-banner-accent">
            {updateMessage}
          </div>
        {/if}

        {#if summary.notices[0]}
          {@const activeNotice = summary.notices[0]}
          <div class="workspace-subpanel p-4">
            <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p class="text-sm font-semibold text-foreground">{activeNotice.title}</p>
                <p class="mt-1 text-sm leading-6 text-muted-foreground">{activeNotice.detail}</p>
              </div>
              <div class="flex flex-wrap gap-2">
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
          </div>
        {/if}

        <div class="dashboard-overview-grid">
          {#each buildOverviewCards(summary) as card (card.title)}
            <article class="dashboard-overview-card" data-tone={getCardClasses(card.tone)}>
              <p class="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">{card.title}</p>
              <p class="mt-4 text-lg font-semibold tracking-tight text-foreground">{card.primary}</p>
              <p class="mt-2 text-sm leading-6 text-muted-foreground">{card.secondary}</p>
            </article>
          {/each}
        </div>

        <div class="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4 text-sm text-muted-foreground">
          <p title={formatTime(summary.generatedAt)}>
            Version {appConfig.version} · Last checked {formatRelativeTime(summary.generatedAt)}
          </p>

          <div class="flex flex-wrap items-center gap-2">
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

            <button
              class="secondary-button"
              type="button"
              disabled={pendingAction === "Retry" || Boolean(summary.emptyState)}
              onclick={() =>
                runAction(
                  "Retry",
                  () => rerunNativeSwitchTest(),
                  "Native switch test re-ran for the current page.",
                )}
            >
              Retry switch
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
{/if}
