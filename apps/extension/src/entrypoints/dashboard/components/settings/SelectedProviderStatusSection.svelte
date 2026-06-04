<script lang="ts">
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";
  import { providerAvailability } from "./experimental-section-helpers";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import { getProviderStatusLabel, getProviderStatusTone } from "../../lib/status-display";

  interface Props {
    value: ProvidersExperimentalModel;
    onTestOllamaConnection?: () => void | Promise<void>;
    onRefreshOllamaModels?: () => void | Promise<void>;
    onInitializeWebLlm?: () => void | Promise<void>;
    onRetryWebLlm?: () => void | Promise<void>;
    onInitializeWasm?: () => void | Promise<void>;
    onRetryWasm?: () => void | Promise<void>;
    onClearWasmCaches?: () => void | Promise<void>;
    i18n?: DashboardTranslator;
  }

  let {
    value,
    onTestOllamaConnection,
    onRefreshOllamaModels,
    onInitializeWebLlm,
    onRetryWebLlm,
    onInitializeWasm,
    onRetryWasm,
    onClearWasmCaches,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
  }: Props = $props();

  const selectedProvider = $derived(value.selectedFallbackProvider);
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Selected Provider Status"
    description="Inspect the currently selected fallback provider here. Selection and configuration now live in the Routing section."
  />

  {#if selectedProvider}
    <article class="settings-status-panel">
      <div class="settings-status-header">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <p class="settings-status-title">{selectedProvider.name}</p>
            <span class="settings-status-role">{selectedProvider.role}</span>
            {#each selectedProvider.badges as badge (badge)}
              <span class="settings-status-role">{badge}</span>
            {/each}
          </div>
          <p class="settings-status-copy">{selectedProvider.description}</p>
        </div>

        <StatusBadge
          label={getProviderStatusLabel(selectedProvider.state, i18n)}
          tone={getProviderStatusTone(selectedProvider.state)}
        />
      </div>

      <div class="settings-status-kv">
        <div class="settings-status-kv-row">
          <span>Availability</span>
          <strong>{providerAvailability(selectedProvider)}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Selected provider</span>
          <strong>{selectedProvider.name}</strong>
        </div>
        {#if selectedProvider.transport}
          <div class="settings-status-kv-row">
            <span>Transport</span>
            <strong>{selectedProvider.transport}</strong>
          </div>
        {/if}
      </div>

      <div class="settings-status-actions">
        {#if selectedProvider.id === "ollama"}
          <button
            class="settings-action-button settings-action-button--primary"
            type="button"
            onclick={() => onTestOllamaConnection?.()}
          >
            Test connection
          </button>
          <button
            class="settings-action-button settings-action-button--secondary"
            type="button"
            onclick={() => onRefreshOllamaModels?.()}
          >
            Refresh models
          </button>
        {:else if selectedProvider.id === "webllm"}
          <button
            class="settings-action-button settings-action-button--primary"
            type="button"
            onclick={() => onInitializeWebLlm?.()}
          >
            Load model
          </button>
          <button
            class="settings-action-button settings-action-button--secondary"
            type="button"
            onclick={() => onRetryWebLlm?.()}
          >
            Retry
          </button>
        {:else if selectedProvider.id === "wasm-nmt"}
          <button
            class="settings-action-button settings-action-button--primary"
            type="button"
            onclick={() => onInitializeWasm?.()}
          >
            Initialize
          </button>
          <button
            class="settings-action-button settings-action-button--secondary"
            type="button"
            onclick={() => onRetryWasm?.()}
          >
            Retry
          </button>
          <button
            class="settings-action-button settings-action-button--danger"
            type="button"
            onclick={() => onClearWasmCaches?.()}
          >
            Clear cache
          </button>
        {/if}
      </div>
    </article>
  {/if}
</div>
