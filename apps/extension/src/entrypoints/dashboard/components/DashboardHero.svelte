<script lang="ts">
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import type { DashboardSummary } from "../lib/dashboard-summary";
  import type { DashboardPageViewModel } from "../lib/dashboard-page-presenter";
  import StatusBadge from "./StatusBadge.svelte";

  interface Props {
    summary: DashboardSummary | null;
    viewModel: DashboardPageViewModel;
    pendingAction: string;
    onPrimaryAction: () => void | Promise<void>;
    onRetrySitePath: () => void | Promise<void>;
    onRefresh: () => void | Promise<void>;
  }

  let {
    summary,
    viewModel,
    pendingAction,
    onPrimaryAction,
    onRetrySitePath,
    onRefresh,
  }: Props = $props();
</script>

{#if !summary}
  <section class="current-page-hero">
    <div class="current-page-hero-main">
      <StatusBadge label={viewModel.text.loadingBadge} tone="accent" />
      <h2>{viewModel.text.loadingTitle}</h2>
      <p>
        {viewModel.text.loadingCopy}
      </p>
    </div>
  </section>
{:else}
  <section class="current-page-hero">
    <div class="current-page-hero-main">
      <div class="current-page-hero-meta">
        <StatusBadge label={viewModel.dashboardStatusLabel} tone={viewModel.readyTone} />
        <span>{viewModel.currentSiteLabel} · {viewModel.pageLanguageLabel} -> {viewModel.targetLanguageLabel}</span>
      </div>

      <div>
        <h2>{viewModel.heroTitle}</h2>
        <p>{viewModel.heroCopy}</p>
      </div>

      <div class="current-page-route">
        <span>{viewModel.routeSummary}</span>
        <strong>
          {viewModel.pageLanguageLabel} -> {viewModel.targetLanguageLabel}
        </strong>
      </div>
    </div>

    <div class="current-page-hero-actions">
      <button
        class="primary-button"
        type="button"
        disabled={Boolean(pendingAction)}
        onclick={() => onPrimaryAction()}
      >
        {viewModel.primaryActionLabel}
      </button>

      {#if viewModel.showRetrySitePath}
        <button
          class="secondary-button"
          type="button"
          disabled={pendingAction === viewModel.actionText.retry}
          onclick={() => onRetrySitePath()}
        >
          {viewModel.actionText.retrySitePath}
        </button>
      {/if}

      <button
        class="secondary-button"
        type="button"
        disabled={pendingAction === viewModel.actionText.refresh}
        onclick={() => onRefresh()}
      >
        <RefreshCw class={`size-4 ${pendingAction === viewModel.actionText.refresh ? "animate-spin" : ""}`} />
        {viewModel.actionText.refresh}
      </button>
    </div>
  </section>
{/if}
