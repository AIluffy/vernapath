<script lang="ts">
  import { onMount } from "svelte";
  import appConfig from "~/app.config";
  import type { DashboardPageRoute } from "~/lib/browser/dashboard-page";
  import {
    clearCurrentPageCaches,
    disableRecipeForSite,
    dismissDashboardNotice,
    getDashboardSummary,
    promoteCurrentRecipe,
    refreshCurrentPageAnalysis,
    rerunNativeSwitchTest,
    runQuickLanguageAction,
    switchToLiteMode,
    type DashboardNotice,
    type DashboardQuickAction,
    type DashboardSummary,
  } from "~/lib/shared/dashboard-summary";
  import AppShell from "../components/AppShell.svelte";
  import SectionCard from "../components/SectionCard.svelte";
  import StatusBadge from "../components/StatusBadge.svelte";

  interface Props {
    navigate: (route: DashboardPageRoute) => void;
  }

  const REFRESH_INTERVAL_MS = 8_000;

  let { navigate }: Props = $props();
  let summary = $state<DashboardSummary | null>(null);
  let pendingAction = $state("");
  let updateMessage = $state("");

  function formatTime(value?: string): string {
    if (!value) {
      return "Not analyzed yet";
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  function providerTone(state: string): "neutral" | "accent" | "success" {
    if (state === "ready") {
      return "success";
    }

    if (state === "checking" || state === "initializing" || state === "warming-up") {
      return "accent";
    }

    return "neutral";
  }

  function modeTone(mode: DashboardQuickAction["mode"]): "neutral" | "accent" | "success" {
    return mode === "native" ? "success" : "accent";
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

  async function handleNoticeAction(notice: DashboardNotice, action: DashboardNotice["actions"][number]) {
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

<AppShell
  activeRoute="dashboard"
  eyebrow="Dashboard page"
  title={appConfig.pageTitles.dashboard}
  copy="This view stays anchored to the webpage you selected before opening the dashboard, so it keeps speaking about the current site instead of the extension tab itself."
  routeLabel="Active tab console"
  routeTone="success"
  onNavigate={navigate}
>
  {#if !summary}
    <SectionCard
      eyebrow="Loading"
      title="Preparing dashboard workspace."
      copy="Reading the selected target tab, runtime session, provider state, timeline, and cache snapshot."
      badgeLabel="Please wait"
      badgeTone="accent"
    />
  {:else}
    <div class="grid gap-4">
      <SectionCard
        eyebrow="Top Bar"
        title={summary.topBar.appTitle}
        copy="Dashboard stays pinned to the selected webpage tab until a new page explicitly becomes the dashboard target."
        badgeLabel={summary.topBar.currentMode}
        badgeTone="success"
      >
        <div class="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
          <div class="info-grid">
            <div class="info-row">
              <span>Current mode</span>
              <strong>{summary.topBar.currentMode}</strong>
            </div>
            <div class="info-row">
              <span>Runtime mode</span>
              <strong>{summary.topBar.runtimeMode}</strong>
            </div>
            <div class="info-row">
              <span>Active tab</span>
              <strong>{summary.topBar.targetTitle}</strong>
            </div>
            <div class="info-row">
              <span>URL</span>
              <strong class="truncate text-right">{summary.topBar.targetUrl}</strong>
            </div>
            <div class="info-row">
              <span>Last analysis</span>
              <strong>{formatTime(summary.topBar.lastAnalyzedAt)}</strong>
            </div>
          </div>

          <div class="grid gap-3">
            <button
              class="primary-button"
              type="button"
              disabled={pendingAction === "Refresh"}
              onclick={() =>
                runAction(
                  "Refresh",
                  () => refreshCurrentPageAnalysis(),
                  "Current page analysis refreshed.",
                )}
            >
              Refresh current page analysis
            </button>
            <button class="secondary-button" type="button" onclick={() => navigate("settings")}>
              Open settings
            </button>
            <button
              class="secondary-button"
              type="button"
              disabled={pendingAction === "Retry"}
              onclick={() =>
                runAction(
                  "Retry",
                  () => rerunNativeSwitchTest(),
                  "Native switch test re-ran for the current page.",
                )}
            >
              Re-run native switch test
            </button>
          </div>
        </div>
      </SectionCard>

      {#if updateMessage}
        <SectionCard
          eyebrow="Latest update"
          title="Dashboard state changed."
          copy={updateMessage}
          badgeLabel={pendingAction || "Ready"}
          badgeTone="accent"
        />
      {/if}

      {#if summary.emptyState}
        <SectionCard
          eyebrow="Empty state"
          title={summary.emptyState.title}
          copy={summary.emptyState.detail}
          badgeLabel="No analyzable page"
          badgeTone="accent"
        >
          <div class="flex flex-wrap gap-3">
            <button
              class="secondary-button"
              type="button"
              onclick={() =>
                runAction(
                  "Refresh",
                  () => refreshCurrentPageAnalysis(),
                  "Dashboard tried to refresh the selected page again.",
                )}
            >
              Refresh current page analysis
            </button>
            <button class="secondary-button" type="button" onclick={() => navigate("settings")}>
              Open settings
            </button>
          </div>
        </SectionCard>
      {:else}
        <div class="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
          <SectionCard
            eyebrow="Current Page Summary"
            title="Current page state"
            copy="This summary comes from the selected tab's runtime session and the latest capability analysis."
            badgeLabel={summary.pageSummary.siteClassification}
            badgeTone={
              summary.pageSummary.siteClassification === "mixed" ? "accent" : "success"
            }
          >
            <div class="grid gap-4">
              <div class="info-grid">
                <div class="info-row">
                  <span>Current page language</span>
                  <strong>{summary.pageSummary.pageLanguage}</strong>
                </div>
                <div class="info-row">
                  <span>Capability source</span>
                  <strong>{summary.pageSummary.capabilitySource}</strong>
                </div>
                <div class="info-row">
                  <span>Switch mode</span>
                  <strong>{summary.pageSummary.switchMode}</strong>
                </div>
                <div class="info-row">
                  <span>Last analysis</span>
                  <strong>{formatTime(summary.pageSummary.lastAnalyzedAt)}</strong>
                </div>
              </div>

              <div class="grid gap-3 md:grid-cols-3">
                <div class="mini-card">
                  <p class="field-label">Locale-driven</p>
                  <p class="mt-2 text-sm font-semibold text-stone-900">
                    {summary.pageSummary.localeDriven ? "Yes" : "No"}
                  </p>
                </div>
                <div class="mini-card">
                  <p class="field-label">Mixed</p>
                  <p class="mt-2 text-sm font-semibold text-stone-900">
                    {summary.pageSummary.mixed ? "Yes" : "No"}
                  </p>
                </div>
                <div class="mini-card">
                  <p class="field-label">Server-region-driven</p>
                  <p class="mt-2 text-sm font-semibold text-stone-900">
                    {summary.pageSummary.serverRegionDriven ? "Yes" : "No"}
                  </p>
                </div>
              </div>

              <div class="field-stack">
                <span class="field-label">Supported languages detected</span>
                <div class="flex flex-wrap gap-2">
                  {#each summary.pageSummary.supportedLanguages as language (language.code)}
                    <span class="dashboard-chip">
                      {language.label}
                      {#if language.active}
                        <span class="dashboard-chip-emphasis">active</span>
                      {/if}
                      {#if language.available}
                        <span class="dashboard-chip-emphasis">switchable</span>
                      {/if}
                    </span>
                  {/each}
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            eyebrow="Quick Language Actions"
            title="Current language actions"
            copy="Buttons below still go through the existing language orchestrator and fallback path; Dashboard only selects the target language and reports the result."
            badgeLabel={summary.quickActions.currentLanguage}
            badgeTone="success"
          >
            <div class="grid gap-4">
              <div class="info-grid">
                <div class="info-row">
                  <span>Current language</span>
                  <strong>{summary.quickActions.currentLanguage}</strong>
                </div>
                <div class="info-row">
                  <span>Recommended actions</span>
                  <strong>{summary.quickActions.recommended.length}</strong>
                </div>
                <div class="info-row">
                  <span>Full language list</span>
                  <strong>{summary.quickActions.all.length}</strong>
                </div>
              </div>

              <div class="field-stack">
                <span class="field-label">Recommended</span>
                <div class="flex flex-wrap gap-2">
                  {#each summary.quickActions.recommended as action (action.code)}
                    <button
                      class={action.active ? "primary-button" : "secondary-button"}
                      type="button"
                      disabled={Boolean(pendingAction)}
                      onclick={() =>
                        runAction(
                          action.label,
                          () => runQuickLanguageAction(action.code),
                          `${action.label} switch path completed.`,
                        )}
                    >
                      {action.label}
                    </button>
                  {/each}
                </div>
              </div>

              <div class="field-stack">
                <span class="field-label">Complete language list</span>
                <div class="grid gap-2">
                  {#each summary.quickActions.all as action (action.code)}
                    <button
                      class="dashboard-action-row"
                      type="button"
                      disabled={Boolean(pendingAction) || action.active}
                      onclick={() =>
                        runAction(
                          action.label,
                          () => runQuickLanguageAction(action.code),
                          `${action.label} switch path completed.`,
                        )}
                    >
                      <span class="flex items-center gap-3">
                        <span class="text-sm font-semibold text-stone-900">{action.label}</span>
                        <StatusBadge label={action.mode} tone={modeTone(action.mode)} />
                        {#if action.active}
                          <StatusBadge label="active" tone="neutral" />
                        {/if}
                      </span>
                      <span class="text-xs uppercase tracking-[0.18em] text-stone-500">
                        {action.mode === "native" ? "Native / verify" : "Fallback if needed"}
                      </span>
                    </button>
                  {/each}
                </div>
              </div>
            </div>
          </SectionCard>
        </div>

        <div class="grid gap-4 xl:grid-cols-[1fr_1fr]">
          <SectionCard
            eyebrow="Active Provider Summary"
            title="Current routing and fallback posture"
            copy="These provider cards are a target-tab-specific summary layered on top of the existing provider status system."
            badgeLabel={summary.providerSummary.activeProvider}
          >
            <div class="grid gap-4">
              <div class="info-grid">
                <div class="info-row">
                  <span>Current strategy</span>
                  <strong>{summary.providerSummary.currentStrategy}</strong>
                </div>
                <div class="info-row">
                  <span>Current fallback provider</span>
                  <strong>{summary.providerSummary.currentFallbackProvider}</strong>
                </div>
                <div class="info-row">
                  <span>Native switch availability</span>
                  <strong>{summary.providerSummary.nativeSwitchAvailability}</strong>
                </div>
              </div>

              <div class="grid gap-3">
                {#each summary.providerSummary.providers as provider (provider.id)}
                  <div class="dashboard-provider-row">
                    <div>
                      <div class="flex items-center gap-2">
                        <p class="text-sm font-semibold text-stone-900">{provider.name}</p>
                        <StatusBadge
                          label={provider.state.replace(/-/g, " ")}
                          tone={providerTone(provider.state)}
                        />
                      </div>
                      <p class="mt-2 text-sm leading-6 text-stone-600">{provider.detail}</p>
                    </div>
                    <p class="text-xs uppercase tracking-[0.18em] text-stone-500">
                      {provider.actionLabel}
                    </p>
                  </div>
                {/each}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            eyebrow="Last Action Timeline"
            title="Recent action chain"
            copy="Timeline items are normalized in the dashboard summary façade so the UI only renders the latest action story."
            badgeLabel={`${summary.timeline.length} events`}
          >
            <div class="grid gap-3">
              {#each summary.timeline as event (event.id)}
                <div class="timeline-row">
                  <div class="timeline-marker"></div>
                  <div class="flex-1">
                    <div class="flex flex-wrap items-center justify-between gap-3">
                      <p class="text-sm font-semibold text-stone-900">{event.title}</p>
                      <span class="text-xs uppercase tracking-[0.18em] text-stone-500">
                        {formatTime(event.createdAt)}
                      </span>
                    </div>
                    <p class="mt-2 text-sm leading-6 text-stone-600">{event.detail}</p>
                  </div>
                </div>
              {/each}
            </div>
          </SectionCard>
        </div>
      {/if}

      <div class="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <SectionCard
          eyebrow="Runtime & Cache Snapshot"
          title="Current runtime and cache state"
          copy="Snapshot cards below keep the current page context visible while also giving you scoped cache and recipe actions."
          badgeLabel={summary.runtimeSnapshot.activeProvider}
          badgeTone="success"
        >
          <div class="grid gap-4">
            <div class="info-grid">
              <div class="info-row">
                <span>Capability cache hit / miss</span>
                <strong>
                  {summary.runtimeSnapshot.capabilityCache.hits} / {summary.runtimeSnapshot.capabilityCache.misses}
                </strong>
              </div>
              <div class="info-row">
                <span>Recipe cache hit / miss</span>
                <strong>
                  {summary.runtimeSnapshot.recipeCache.hits} / {summary.runtimeSnapshot.recipeCache.misses}
                </strong>
              </div>
              <div class="info-row">
                <span>Translation cache hit / miss</span>
                <strong>
                  {summary.runtimeSnapshot.translationCache.hits} / {summary.runtimeSnapshot.translationCache.misses}
                </strong>
              </div>
              <div class="info-row">
                <span>Runtime mode</span>
                <strong>{summary.runtimeSnapshot.runtimeMode}</strong>
              </div>
              <div class="info-row">
                <span>Active provider</span>
                <strong>{summary.runtimeSnapshot.activeProvider}</strong>
              </div>
              <div class="info-row">
                <span>Recipe disabled for this site</span>
                <strong>{summary.runtimeSnapshot.siteRecipeDisabled ? "Yes" : "No"}</strong>
              </div>
            </div>

            <div class="flex flex-wrap gap-3">
              <button
                class="secondary-button"
                type="button"
                disabled={Boolean(pendingAction)}
                onclick={() =>
                  runAction(
                    "Clear caches",
                    () => clearCurrentPageCaches(),
                    "Current page caches cleared.",
                  )}
              >
                Clear current page caches
              </button>
              <button
                class="secondary-button"
                type="button"
                disabled={Boolean(pendingAction)}
                onclick={() =>
                  runAction(
                    "Disable recipe",
                    () => disableRecipeForSite(),
                    "Recipe cache disabled for this site.",
                  )}
              >
                Disable recipe for this site
              </button>
              <button
                class="secondary-button"
                type="button"
                disabled={Boolean(pendingAction)}
                onclick={() =>
                  runAction(
                    "Promote recipe",
                    () => promoteCurrentRecipe(),
                    "Current recipe promoted.",
                  )}
              >
                Promote current recipe
              </button>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          eyebrow="Recent Errors / Notices"
          title="Actionable notices"
          copy="Notices surface provider availability, permissions, verification failures, and classification hints without turning the dashboard into a full diagnostics console."
          badgeLabel={`${summary.notices.length} notices`}
          badgeTone={summary.notices.length > 0 ? "accent" : "success"}
        >
          <div class="grid gap-3">
            {#if summary.notices.length === 0}
              <div class="mini-card">
                <p class="text-sm leading-6 text-stone-600">
                  No urgent notices are active for the selected page right now.
                </p>
              </div>
            {:else}
              {#each summary.notices as notice (notice.id)}
                <div class="notice-card">
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div class="flex items-center gap-2">
                        <p class="text-sm font-semibold text-stone-900">{notice.title}</p>
                        <StatusBadge
                          label={notice.tone === "accent" ? "attention" : "notice"}
                          tone={notice.tone}
                        />
                      </div>
                      <p class="mt-2 text-sm leading-6 text-stone-600">{notice.detail}</p>
                    </div>
                  </div>

                  <div class="mt-4 flex flex-wrap gap-2">
                    {#each notice.actions as action (action)}
                      <button
                        class={action === "dismiss" ? "secondary-button" : "primary-button"}
                        type="button"
                        disabled={Boolean(pendingAction)}
                        onclick={() => handleNoticeAction(notice, action)}
                      >
                        {action === "retry-switch"
                          ? "Retry"
                          : action === "switch-lite"
                            ? "Switch to lite mode"
                            : action === "open-settings"
                              ? "Open settings"
                              : "Dismiss"}
                      </button>
                    {/each}
                  </div>
                </div>
              {/each}
            {/if}
          </div>
        </SectionCard>
      </div>
    </div>
  {/if}
</AppShell>
