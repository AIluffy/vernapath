<script lang="ts">
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import X from "@lucide/svelte/icons/x";
  import type { ProviderWorkspaceConfigItemModel } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import {
    getProviderModelStatusLabel,
    getProviderModelStatusTone,
  } from "../../lib/settings-page-provider-display";
  import StatusBadge from "../StatusBadge.svelte";

  interface Props {
    item: ProviderWorkspaceConfigItemModel;
    cancelSubmitting?: boolean;
    refreshSubmitting?: boolean;
    i18n?: DashboardTranslator;
    onCancel: () => void | Promise<void>;
    onRefreshStatus: () => void | Promise<void>;
  }

  let {
    item,
    cancelSubmitting = false,
    refreshSubmitting = false,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onCancel,
    onRefreshStatus,
  }: Props = $props();
  const load = $derived(item.translationProvider?.webllmModelLoad ?? null);
</script>

{#if load}
  <div class="provider-management-runtime-card">
    <div class="settings-status-header">
      <div class="min-w-0">
        <p class="settings-status-title">{i18n.t("settings.provider.browserModel")}</p>
        <p class="settings-status-copy">{load.model}</p>
      </div>
      <StatusBadge
        label={getProviderModelStatusLabel(item, i18n)}
        tone={getProviderModelStatusTone(item)}
      />
    </div>

    {#if load.busy}
      <div class="settings-progress">
        <div class="settings-progress-header">
          <span>{load.progressLabel ?? load.detail}</span>
          <strong>{load.progressPercent}%</strong>
        </div>
        <div class="settings-progress-track" aria-hidden="true">
          <div class="settings-progress-bar" style={`width: ${load.progressPercent}%`}></div>
        </div>
      </div>
      <div class="settings-status-actions webllm-panel-actions">
        <button
          class="settings-action-button settings-action-button--danger"
          type="button"
          disabled={cancelSubmitting}
          onclick={() => onCancel()}
        >
          <X />
          {i18n.t("settings.provider.cancel")}
        </button>
      </div>
    {:else}
      <p class="webllm-model-detail">{load.detail}</p>
      <div class="settings-status-actions webllm-panel-actions">
        <button
          class="settings-action-button settings-action-button--secondary"
          type="button"
          disabled={refreshSubmitting}
          onclick={() => onRefreshStatus()}
        >
          <RefreshCw />
          {i18n.t("settings.provider.refreshStatus")}
        </button>
      </div>
    {/if}
  </div>
{/if}
