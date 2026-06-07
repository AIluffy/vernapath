<script lang="ts">
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import type {
    ProviderWorkspaceConfigItemModel,
    TranslationProviderCardModel,
  } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import {
    formatProviderLanguagePair,
    getProviderModelStatusLabel,
    getProviderModelStatusTone,
    getProviderRuntimeActionLabel,
    getProviderRuntimeStatusLabel,
  } from "../../lib/settings-page-provider-display";
  import SettingRow from "../SettingRow.svelte";
  import StatusBadge from "../StatusBadge.svelte";

  interface Props {
    item: ProviderWorkspaceConfigItemModel;
    provider: TranslationProviderCardModel;
    busy?: boolean;
    i18n?: DashboardTranslator;
    onRuntimeAction: (provider: TranslationProviderCardModel) => void | Promise<void>;
  }

  let {
    item,
    provider,
    busy = false,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onRuntimeAction,
  }: Props = $props();
  const load = $derived(provider.wasmNmtModelLoad);
</script>

{#if load}
  <div class="settings-list provider-config-list">
    <SettingRow
      title={i18n.t("settings.provider.wasmPair")}
      description={formatProviderLanguagePair(load.pairLabel, i18n)}
      inset
    >
      <div class="wasm-nmt-pair-control">
        <div class="wasm-nmt-pair-status">
          <StatusBadge
            label={getProviderModelStatusLabel(item, i18n)}
            tone={getProviderModelStatusTone(item)}
          />
        </div>

        {#if load.busy}
          <div class="settings-progress wasm-nmt-pair-progress">
            <div class="settings-progress-header">
              <span>{load.progressLabel ?? load.detail}</span>
              <strong>{load.progressPercent}%</strong>
            </div>
            <div class="settings-progress-track" aria-hidden="true">
              <div class="settings-progress-bar" style={`width: ${load.progressPercent}%`}></div>
            </div>
          </div>
        {:else if load.action}
          <div class="settings-status-actions wasm-nmt-pair-actions">
            <button
              class="settings-action-button settings-action-button--primary"
              type="button"
              disabled={busy}
              onclick={() => onRuntimeAction(provider)}
            >
              <RefreshCw />
              {getProviderRuntimeActionLabel(
                load.actionLabel ?? getProviderRuntimeStatusLabel(provider, i18n),
                i18n,
              )}
            </button>
          </div>
        {/if}
      </div>
    </SettingRow>
  </div>
{/if}
