<script lang="ts">
  import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
  import SettingRow from "../SettingRow.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";
  import {
    formatStoredAt,
    toAiListId,
    type AiProviderModel,
  } from "./experimental-section-helpers";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import { getProviderStatusLabel, getProviderStatusTone } from "../../lib/status-display";

  interface Props {
    provider: AiProviderModel;
    customProviders: ProvidersExperimentalModel["customProviders"];
    onAiProviderEnabledChange?: (providerId: string, value: boolean) => void | Promise<void>;
    onAiCustomProviderChange?: (config: OpenAiCompatibleProviderConfig) => void | Promise<void>;
    onAiProviderBaseUrlChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderDefaultModelChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderApiKeyChange?: (providerId: string, value: string) => void | Promise<void>;
    onRefreshAiProviderHealth?: (providerId: string) => void | Promise<void>;
    onClearAiProviderApiKey?: (providerId: string) => void | Promise<void>;
    onRemoveAiCustomProvider?: (providerId: string) => void | Promise<void>;
    i18n?: DashboardTranslator;
  }

  let {
    provider,
    customProviders,
    onAiProviderEnabledChange,
    onAiCustomProviderChange,
    onAiProviderBaseUrlChange,
    onAiProviderDefaultModelChange,
    onAiProviderApiKeyChange,
    onRefreshAiProviderHealth,
    onClearAiProviderApiKey,
    onRemoveAiCustomProvider,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
  }: Props = $props();

  const customProvider = $derived(customProviders[provider.id]);
</script>

<article class="settings-status-panel">
  <div class="settings-status-header">
    <div class="min-w-0">
      <div class="flex flex-wrap items-center gap-3">
        {#if provider.logoUrl}
          <img
            class="h-8 w-8 rounded-lg border border-border/60 bg-background/80 p-1 object-contain"
            src={provider.logoUrl}
            alt={`${provider.label} logo`}
          />
        {/if}
        <div class="flex flex-wrap items-center gap-2">
          <p class="settings-status-title">{provider.label}</p>
          <span class="settings-status-role">{provider.catalogSource}</span>
          <span class="settings-status-role">{provider.transport}</span>
          {#if provider.selectedAsSmall}
            <span class="settings-status-role">Small</span>
          {/if}
          {#if provider.isCustom}
            <span class="settings-status-role">{provider.preset ?? "custom"}</span>
          {/if}
        </div>
      </div>
      <p class="settings-status-copy">
        Provider ID: {provider.id}
        {#if provider.baseUrl}
          · Endpoint: {provider.baseUrl}
        {/if}
      </p>
    </div>

    <StatusBadge
      label={getProviderStatusLabel(provider.healthStatus, i18n)}
      tone={getProviderStatusTone(provider.healthStatus)}
    />
  </div>

  <div class="settings-status-kv">
    <div class="settings-status-kv-row">
      <span>Resolved status</span>
      <strong>{getProviderStatusLabel(provider.enabled ? "enabled" : "disabled", i18n)}</strong>
    </div>
    <div class="settings-status-kv-row">
      <span>Default model</span>
      <strong>{provider.defaultModel ?? "Unset"}</strong>
    </div>
    <div class="settings-status-kv-row">
      <span>Health checked</span>
      <strong>{formatStoredAt(provider.healthCheckedAt)}</strong>
    </div>
    <div class="settings-status-kv-row">
      <span>Credential</span>
      <strong>
        {provider.credential.hasApiKey
          ? provider.credential.apiKeyMasked
          : getProviderStatusLabel("not_configured", i18n)}
      </strong>
    </div>
  </div>

  <div class="settings-list">
    <SettingRow
      label="Allow provider"
      hint="This toggle updates the gateway enable/disable lists without touching credentials."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={provider.enabled}
          onToggle={(nextValue) => onAiProviderEnabledChange?.(provider.id, nextValue)}
        />
      </div>
    </SettingRow>

    {#if provider.isCustom && customProvider}
      <SettingRow label="Label" hint="Display label for this custom OpenAI-compatible provider.">
        <input
          class="settings-input"
          value={customProvider.label ?? provider.label}
          onchange={(event) =>
            onAiCustomProviderChange?.({
              ...customProvider,
              label: (event.currentTarget as HTMLInputElement).value.trim() || provider.id,
            })}
        />
      </SettingRow>
    {/if}

    {#if provider.transport === "http-api"}
      <SettingRow label="Base URL" hint="Provider endpoint used by gateway execution and health checks.">
        <input
          class="settings-input"
          value={provider.baseUrl ?? ""}
          placeholder="https://api.example.com/v1"
          onchange={(event) =>
            provider.isCustom && customProvider
              ? onAiCustomProviderChange?.({
                  ...customProvider,
                  baseUrl: (event.currentTarget as HTMLInputElement).value.trim(),
                })
              : onAiProviderBaseUrlChange?.(
                  provider.id,
                  (event.currentTarget as HTMLInputElement).value,
                )}
        />
      </SettingRow>
    {/if}

    <SettingRow
      label="Provider default model"
      hint="Optional provider-level default used when the ordered model chain is empty."
    >
      <div>
        <input
          class="settings-input"
          value={provider.defaultModel ?? ""}
          list={toAiListId(provider.id)}
          placeholder="provider/model or model"
          onchange={(event) =>
            provider.isCustom && customProvider
              ? onAiCustomProviderChange?.({
                  ...customProvider,
                  defaultModel:
                    (event.currentTarget as HTMLInputElement).value.trim() || undefined,
                })
              : onAiProviderDefaultModelChange?.(
                  provider.id,
                  (event.currentTarget as HTMLInputElement).value,
                )}
        />
        <datalist id={toAiListId(provider.id)}>
          {#each provider.models as model (model.value)}
            <option value={model.value}>{model.label}</option>
          {/each}
        </datalist>
      </div>
    </SettingRow>

    {#if provider.transport === "http-api"}
      <SettingRow
        label="API key"
        hint="Secrets are stored separately from provider config. Enter a new key to replace the current one."
      >
        <input
          class="settings-input"
          type="password"
          placeholder={provider.credential.hasApiKey
            ? `Stored (${provider.credential.apiKeyMasked})`
            : "Enter API key"}
          onchange={(event) =>
            onAiProviderApiKeyChange?.(
              provider.id,
              (event.currentTarget as HTMLInputElement).value,
            )}
        />
      </SettingRow>
    {/if}
  </div>

  <div class="settings-summary-panel">
    <p class="settings-summary-title">Model inventory</p>
    <div class="settings-summary-lines">
      <p class="settings-summary-line">
        {provider.availableModels.length > 0
          ? provider.availableModels.join(", ")
          : "No discovered models yet. Manual model entry is still allowed."}
      </p>
    </div>
  </div>

  <div class="settings-status-actions">
    <button
      class="settings-action-button settings-action-button--secondary"
      type="button"
      onclick={() => onRefreshAiProviderHealth?.(provider.id)}
    >
      Refresh health
    </button>

    {#if provider.transport === "http-api" && provider.credential.hasApiKey}
      <button
        class="settings-action-button settings-action-button--danger"
        type="button"
        onclick={() => onClearAiProviderApiKey?.(provider.id)}
      >
        Clear API key
      </button>
    {/if}

    {#if provider.isCustom}
      <button
        class="settings-action-button settings-action-button--danger"
        type="button"
        onclick={() => onRemoveAiCustomProvider?.(provider.id)}
      >
        Remove provider
      </button>
    {/if}
  </div>
</article>
