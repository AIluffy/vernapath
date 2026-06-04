<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import { DEFAULT_AI_REQUEST_TIMEOUT_MS } from "~/lib/domains/ai/runtime/constants";
  import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";
  import { formatStoredAt } from "./experimental-section-helpers";

  interface Props {
    value: ProvidersExperimentalModel;
    onRefreshAiCatalog?: () => void | Promise<void>;
    onAiSmallModelChange?: (value: string) => void | Promise<void>;
    onAiEnabledProvidersChange?: (value: string) => void | Promise<void>;
    onAiDisabledProvidersChange?: (value: string) => void | Promise<void>;
    onAiRetryCountChange?: (value: number) => void | Promise<void>;
    onAiTimeoutChange?: (value: number | false) => void | Promise<void>;
    onAiCatalogMaxAgeChange?: (value: number) => void | Promise<void>;
  }

  let {
    value,
    onRefreshAiCatalog,
    onAiSmallModelChange,
    onAiEnabledProvidersChange,
    onAiDisabledProvidersChange,
    onAiRetryCountChange,
    onAiTimeoutChange,
    onAiCatalogMaxAgeChange,
  }: Props = $props();
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="AI Gateway"
    description="All AI translation and LLM detection requests now resolve through one model-driven gateway backed by models.dev catalog metadata plus local overlays."
  />

  <div class="settings-summary-panel">
    <div class="settings-summary-lines">
      <div class="settings-status-kv-row">
        <span>Catalog source</span>
        <strong>{value.ai.catalog.source}</strong>
      </div>
      <div class="settings-status-kv-row">
        <span>Catalog updated</span>
        <strong>{formatStoredAt(value.ai.catalog.updatedAt)}</strong>
      </div>
      <div class="settings-status-kv-row">
        <span>Providers</span>
        <strong>{value.ai.catalog.providerCount}</strong>
      </div>
      <div class="settings-status-kv-row">
        <span>Models</span>
        <strong>{value.ai.catalog.modelCount}</strong>
      </div>
    </div>

    <div class="settings-status-actions mt-4">
      <button
        class="settings-action-button settings-action-button--secondary"
        type="button"
        onclick={() => onRefreshAiCatalog?.()}
      >
        Refresh catalog
      </button>
    </div>
  </div>

  <datalist id="ai-model-options">
    {#each value.ai.modelOptions as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </datalist>

  <div class="settings-list">
    <SettingRow
      label="Small model"
      hint="Used first for structured detection. Leave blank to fall back to the default model."
    >
      <input
        class="settings-input"
        value={value.ai.smallModel ?? ""}
        list="ai-model-options"
        placeholder="provider/model"
        onchange={(event) => onAiSmallModelChange?.((event.currentTarget as HTMLInputElement).value)}
      />
    </SettingRow>

    <SettingRow
      label="Allowed providers"
      hint="Optional allowlist. Leave blank to allow every provider except those on the blocked list."
    >
      <input
        class="settings-input"
        value={value.ai.enabledProviders.join(", ")}
        placeholder="ollama, webllm, openai"
        onchange={(event) =>
          onAiEnabledProvidersChange?.((event.currentTarget as HTMLInputElement).value)}
      />
    </SettingRow>

    <SettingRow
      label="Blocked providers"
      hint="Comma-separated denylist. Blocked providers always win over the allowed list."
    >
      <input
        class="settings-input"
        value={value.ai.disabledProviders.join(", ")}
        placeholder="gateway, lmstudio"
        onchange={(event) =>
          onAiDisabledProvidersChange?.((event.currentTarget as HTMLInputElement).value)}
      />
    </SettingRow>

    <SettingRow
      label="Retry count"
      hint="Transport/runtime retries per candidate before the gateway moves on to the next model."
    >
      <input
        class="settings-input"
        type="number"
        min="0"
        max="10"
        step="1"
        value={value.ai.retryCount}
        onchange={(event) => onAiRetryCountChange?.(Number((event.currentTarget as HTMLInputElement).value))}
      />
    </SettingRow>

    <SettingRow label="Timeout (ms)" hint="Leave blank to disable gateway timeout enforcement.">
      <input
        class="settings-input"
        type="number"
        min="0"
        step="100"
        value={value.ai.timeoutMs === false ? "" : value.ai.timeoutMs}
        placeholder={String(DEFAULT_AI_REQUEST_TIMEOUT_MS)}
        onchange={(event) => {
          const nextValue = (event.currentTarget as HTMLInputElement).value.trim();
          return onAiTimeoutChange?.(nextValue ? Number(nextValue) : false);
        }}
      />
    </SettingRow>

    <SettingRow
      label="Catalog max age (hours)"
      hint="Maximum age for cached models.dev metadata before the extension refreshes it."
    >
      <input
        class="settings-input"
        type="number"
        min="1"
        step="1"
        value={value.ai.catalogMaxAgeHours}
        onchange={(event) =>
          onAiCatalogMaxAgeChange?.(Number((event.currentTarget as HTMLInputElement).value))}
      />
    </SettingRow>
  </div>
</div>
