<script lang="ts">
  import type { DashboardNotice, DashboardSummary } from "../lib/dashboard-summary";
  import type { DashboardPageViewModel } from "../lib/dashboard-page-presenter";
  import StatusBadge from "./StatusBadge.svelte";

  type NoticeAction = DashboardNotice["actions"][number];

  interface Props {
    summary: DashboardSummary;
    viewModel: DashboardPageViewModel;
    pendingAction: string;
    onNoticeAction: (notice: DashboardNotice, action: NoticeAction) => void | Promise<void>;
  }

  let { summary, viewModel, pendingAction, onNoticeAction }: Props = $props();
</script>

<section class="diagnostics-card" id="dashboard-diagnostics">
  <div>
    <div class="diagnostics-card-title-row">
      <h2>{viewModel.diagnosticsTitle}</h2>
      <StatusBadge
        label={viewModel.diagnosticsBadgeLabel}
        tone={viewModel.diagnosticsTone}
      />
    </div>
    <p title={viewModel.generatedAtTitle}>
      {viewModel.diagnosticsVersionLastChecked}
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
            class="ghost-button"
            type="button"
            disabled={Boolean(pendingAction)}
            onclick={() => onNoticeAction(activeNotice, action)}
          >
            {viewModel.noticeActionLabels[action]}
          </button>
        {/each}
      </div>
    </div>
  {:else}
    <p class="diagnostics-card-copy">{viewModel.text.diagnosticsClean}</p>
  {/if}
</section>
