<script lang="ts">
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";
  import { providerBadgeTone, providerAvailability } from "./experimental-section-helpers";

  interface Props {
    value: ProvidersExperimentalModel;
    mockTranslationEnabled?: boolean;
    onTestOllamaConnection?: () => void | Promise<void>;
    onRefreshOllamaModels?: () => void | Promise<void>;
    onInitializeWebLlm?: () => void | Promise<void>;
    onRetryWebLlm?: () => void | Promise<void>;
    onInitializeWasm?: () => void | Promise<void>;
    onRetryWasm?: () => void | Promise<void>;
    onClearWasmCaches?: () => void | Promise<void>;
    onReselectMockProvider?: () => void | Promise<void>;
  }

  let {
    value,
    mockTranslationEnabled = false,
    onTestOllamaConnection,
    onRefreshOllamaModels,
    onInitializeWebLlm,
    onRetryWebLlm,
    onInitializeWasm,
    onRetryWasm,
    onClearWasmCaches,
    onReselectMockProvider,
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
          label={selectedProvider.state.replace(/-/g, " ")}
          tone={providerBadgeTone(selectedProvider)}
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

      <p class="settings-status-detail">{selectedProvider.detail}</p>

      <div class="settings-status-actions">
        {#if selectedProvider.id === "ollama"}
          <button class="settings-action-button" type="button" onclick={() => onTestOllamaConnection?.()}>
            Test connection
          </button>
          <button class="settings-action-button" type="button" onclick={() => onRefreshOllamaModels?.()}>
            Refresh models
          </button>
        {:else if selectedProvider.id === "webllm"}
          <button class="settings-action-button" type="button" onclick={() => onInitializeWebLlm?.()}>
            Load model
          </button>
          <button class="settings-action-button" type="button" onclick={() => onRetryWebLlm?.()}>
            Retry
          </button>
        {:else if selectedProvider.id === "wasm-nmt"}
          <button class="settings-action-button" type="button" onclick={() => onInitializeWasm?.()}>
            Initialize
          </button>
          <button class="settings-action-button" type="button" onclick={() => onRetryWasm?.()}>
            Retry
          </button>
          <button class="settings-action-button" type="button" onclick={() => onClearWasmCaches?.()}>
            Clear cache
          </button>
        {:else if mockTranslationEnabled && selectedProvider.id === "mock"}
          <button class="settings-action-button" type="button" onclick={() => onReselectMockProvider?.()}>
            Re-select provider
          </button>
        {/if}
      </div>
    </article>
  {/if}
</div>
