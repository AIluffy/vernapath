<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type {
    CacheExperimentalModel,
    ProvidersExperimentalModel,
  } from "../../lib/settings-page-model";
  import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

  interface Props {
    variant: "providers" | "cache";
    providersValue?: ProvidersExperimentalModel;
    cacheValue?: CacheExperimentalModel;
    mockTranslationEnabled?: boolean;
    onNativeFirstToggle?: (value: boolean) => void | Promise<void>;
    onOpenCurrentPageLauncherHint?: () => void | Promise<void>;
    onApplyLitePreset?: () => void | Promise<void>;
    onTestOllamaConnection?: () => void | Promise<void>;
    onRefreshOllamaModels?: () => void | Promise<void>;
    onInitializeWebLlm?: () => void | Promise<void>;
    onWarmupWebLlm?: () => void | Promise<void>;
    onRetryWebLlm?: () => void | Promise<void>;
    onInitializeWasm?: () => void | Promise<void>;
    onRetryWasm?: () => void | Promise<void>;
    onClearWasmCaches?: () => void | Promise<void>;
    onReselectMockProvider?: () => void | Promise<void>;
    onRefreshAiCatalog?: () => void | Promise<void>;
    onAiSmallModelChange?: (value: string) => void | Promise<void>;
    onAiEnabledProvidersChange?: (value: string) => void | Promise<void>;
    onAiDisabledProvidersChange?: (value: string) => void | Promise<void>;
    onAiRetryCountChange?: (value: number) => void | Promise<void>;
    onAiTimeoutChange?: (value: number | false) => void | Promise<void>;
    onAiCatalogMaxAgeChange?: (value: number) => void | Promise<void>;
    onAiProviderEnabledChange?: (providerId: string, value: boolean) => void | Promise<void>;
    onAiCustomProviderChange?: (config: OpenAiCompatibleProviderConfig) => void | Promise<void>;
    onAiProviderBaseUrlChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderDefaultModelChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderApiKeyChange?: (providerId: string, value: string) => void | Promise<void>;
    onRefreshAiProviderHealth?: (providerId: string) => void | Promise<void>;
    onClearAiProviderApiKey?: (providerId: string) => void | Promise<void>;
    onRemoveAiCustomProvider?: (providerId: string) => void | Promise<void>;
    onOllamaAutoDetectChange?: (value: boolean) => void | Promise<void>;
    onCacheEnabledChange?: (value: boolean) => void | Promise<void>;
    onRecipeCacheEnabledChange?: (value: boolean) => void | Promise<void>;
    onTranslationCacheEnabledChange?: (value: boolean) => void | Promise<void>;
    onWebllmAutoWarmupChange?: (value: boolean) => void | Promise<void>;
    onWebllmModelChange?: (value: string) => void | Promise<void>;
    onRecipeCacheTtlChange?: (value: number) => void | Promise<void>;
    onMaxCacheEntriesChange?: (value: number) => void | Promise<void>;
    onOllamaHealthCheckIntervalChange?: (value: number) => void | Promise<void>;
    onWasmEnabledChange?: (value: boolean) => void | Promise<void>;
    onWasmAutoInitializeChange?: (value: boolean) => void | Promise<void>;
    onResetCapabilityCache?: () => void | Promise<void>;
    onResetRecipeCache?: () => void | Promise<void>;
    onResetTranslationCache?: () => void | Promise<void>;
    onResetProviderStates?: () => void | Promise<void>;
    onResetAllSettings?: () => void | Promise<void>;
  }

  let {
    variant,
    providersValue,
    cacheValue,
    mockTranslationEnabled = false,
    onNativeFirstToggle,
    onOpenCurrentPageLauncherHint,
    onApplyLitePreset,
    onTestOllamaConnection,
    onRefreshOllamaModels,
    onInitializeWebLlm,
    onWarmupWebLlm,
    onRetryWebLlm,
    onInitializeWasm,
    onRetryWasm,
    onClearWasmCaches,
    onReselectMockProvider,
    onRefreshAiCatalog,
    onAiSmallModelChange,
    onAiEnabledProvidersChange,
    onAiDisabledProvidersChange,
    onAiRetryCountChange,
    onAiTimeoutChange,
    onAiCatalogMaxAgeChange,
    onAiProviderEnabledChange,
    onAiCustomProviderChange,
    onAiProviderBaseUrlChange,
    onAiProviderDefaultModelChange,
    onAiProviderApiKeyChange,
    onRefreshAiProviderHealth,
    onClearAiProviderApiKey,
    onRemoveAiCustomProvider,
    onOllamaAutoDetectChange,
    onCacheEnabledChange,
    onRecipeCacheEnabledChange,
    onTranslationCacheEnabledChange,
    onWebllmAutoWarmupChange,
    onWebllmModelChange,
    onRecipeCacheTtlChange,
    onMaxCacheEntriesChange,
    onOllamaHealthCheckIntervalChange,
    onWasmEnabledChange,
    onWasmAutoInitializeChange,
    onResetCapabilityCache,
    onResetRecipeCache,
    onResetTranslationCache,
    onResetProviderStates,
    onResetAllSettings,
  }: Props = $props();

  let customProviderId = $state("");
  let customProviderLabel = $state("");
  let customProviderBaseUrl = $state("");
  let customProviderDefaultModel = $state("");

  function providerRole(providerId: string): string {
    return providersValue?.managedProviders.find((provider) => provider.id === providerId)?.role ?? "Fallback provider";
  }

  function providerAvailability(provider: ProvidersExperimentalModel["managedProviders"][number]): string {
    if (provider.supported === false) {
      return "Unavailable";
    }

    if (provider.state === "ready") {
      return "Ready";
    }

    if (provider.state === "unsupported") {
      return "Unsupported";
    }

    return "Conditional";
  }

  function providerBadgeTone(
    provider: ProvidersExperimentalModel["managedProviders"][number],
  ): "neutral" | "accent" | "success" {
    if (provider.state === "ready") {
      return "success";
    }

    if (
      provider.state === "unsupported" ||
      provider.state === "offline" ||
      provider.state === "not-installed"
    ) {
      return "neutral";
    }

    return "accent";
  }

  function aiStatusTone(status: string): "neutral" | "accent" | "success" {
    if (status === "ready") {
      return "success";
    }

    if (
      status === "checking" ||
      status === "initializing" ||
      status === "warming-up" ||
      status === "downloading"
    ) {
      return "accent";
    }

    return "neutral";
  }

  function formatVram(vram: number): string {
    if (vram <= 0) {
      return "VRAM unknown";
    }

    return vram >= 1024 ? `${(vram / 1024).toFixed(1)} GB VRAM` : `${Math.round(vram)} MB VRAM`;
  }

  function formatElapsed(milliseconds: number | undefined): string {
    if (!milliseconds || milliseconds < 1000) {
      return "";
    }

    return `${Math.round(milliseconds / 1000)}s elapsed`;
  }

  function getWebllmProgressPercent(progress: number | undefined): number {
    if (typeof progress !== "number" || !Number.isFinite(progress)) {
      return 0;
    }

    return Math.max(0, Math.min(100, Math.round(progress * 100)));
  }

  function getSelectedWebllmModel() {
    return cacheValue?.webllmModelOptions.find((option) => option.value === cacheValue.webllmModel);
  }

  function formatStoredAt(value: string | undefined): string {
    if (!value) {
      return "Never";
    }

    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) {
      return value;
    }

    return new Date(timestamp).toLocaleString();
  }

  function toAiListId(providerId: string): string {
    return `ai-models-${providerId.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
  }

  function getCustomProvider(providerId: string) {
    return providersValue?.customProviders[providerId];
  }

  async function handleAddCustomProvider() {
    const providerId = customProviderId.trim();
    const baseUrl = customProviderBaseUrl.trim();
    if (!providerId || !baseUrl || !onAiCustomProviderChange) {
      return;
    }

    await onAiCustomProviderChange({
      providerId,
      label: customProviderLabel.trim() || providerId,
      baseUrl,
      defaultModel: customProviderDefaultModel.trim() || undefined,
    });

    customProviderId = "";
    customProviderLabel = "";
    customProviderBaseUrl = "";
    customProviderDefaultModel = "";
  }
</script>

{#if variant === "providers" && providersValue}
  <div class="settings-group">
    <SettingsSectionHeader
      title="Route Status"
      description="Keep native and browser capability cards visible while provider setup stays centralized below."
    />

    <div class="settings-status-grid">
      {#each providersValue.systemProviders as provider (provider.id)}
        <article class="settings-status-panel">
          <div class="settings-status-header">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <p class="settings-status-title">{provider.name}</p>
                <span class="settings-status-role">{providerRole(provider.id)}</span>
              </div>
              <p class="settings-status-copy">{provider.description}</p>
            </div>

            <StatusBadge
              label={provider.state.replace(/-/g, " ")}
              tone={providerBadgeTone(provider)}
            />
          </div>

          <div class="settings-status-kv">
            <div class="settings-status-kv-row">
              <span>Availability</span>
              <strong>{providerAvailability(provider)}</strong>
            </div>
            <div class="settings-status-kv-row">
              <span>Action</span>
              <strong>{provider.actionLabel}</strong>
            </div>
          </div>

          <p class="settings-status-detail">{provider.detail}</p>

          <div class="settings-status-actions">
            {#if provider.id === "native-site-switch"}
              <button class="settings-action-button" type="button" onclick={() => onNativeFirstToggle?.(!providersValue.nativeFirst)}>
                {providersValue.nativeFirst ? "Disable Native First" : "Enable Native First"}
              </button>
              <button
                class="settings-action-button"
                type="button"
                onclick={() => onOpenCurrentPageLauncherHint?.()}
              >
                Open launcher hint
              </button>
            {:else if provider.id === "browser-built-in-translation"}
              <button
                class="settings-action-button"
                type="button"
                onclick={() => onApplyLitePreset?.()}
              >
                Apply Lite preset
              </button>
            {/if}
          </div>
        </article>
      {/each}
    </div>
  </div>

  <div class="settings-group">
    <SettingsSectionHeader
      title="Selected Provider Status"
      description="Inspect the currently selected fallback provider here. Selection and configuration now live in the Routing section."
    />

    {#if providersValue.selectedFallbackProvider}
      <article class="settings-status-panel">
        <div class="settings-status-header">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <p class="settings-status-title">{providersValue.selectedFallbackProvider.name}</p>
              <span class="settings-status-role">{providersValue.selectedFallbackProvider.role}</span>
              {#each providersValue.selectedFallbackProvider.badges as badge (badge)}
                <span class="settings-status-role">{badge}</span>
              {/each}
            </div>
            <p class="settings-status-copy">{providersValue.selectedFallbackProvider.description}</p>
          </div>

          <StatusBadge
            label={providersValue.selectedFallbackProvider.state.replace(/-/g, " ")}
            tone={providerBadgeTone(providersValue.selectedFallbackProvider)}
          />
        </div>

        <div class="settings-status-kv">
          <div class="settings-status-kv-row">
            <span>Availability</span>
            <strong>{providerAvailability(providersValue.selectedFallbackProvider)}</strong>
          </div>
          <div class="settings-status-kv-row">
            <span>Selected provider</span>
            <strong>{providersValue.selectedFallbackProvider.name}</strong>
          </div>
          {#if providersValue.selectedFallbackProvider.transport}
            <div class="settings-status-kv-row">
              <span>Transport</span>
              <strong>{providersValue.selectedFallbackProvider.transport}</strong>
            </div>
          {/if}
        </div>

        <p class="settings-status-detail">{providersValue.selectedFallbackProvider.detail}</p>

        <div class="settings-status-actions">
          {#if providersValue.selectedFallbackProvider.id === "ollama"}
            <button class="settings-action-button" type="button" onclick={() => onTestOllamaConnection?.()}>
              Test connection
            </button>
            <button class="settings-action-button" type="button" onclick={() => onRefreshOllamaModels?.()}>
              Refresh models
            </button>
          {:else if providersValue.selectedFallbackProvider.id === "webllm"}
            <button class="settings-action-button" type="button" onclick={() => onInitializeWebLlm?.()}>
              Initialize
            </button>
            <button class="settings-action-button" type="button" onclick={() => onWarmupWebLlm?.()}>
              Warmup
            </button>
            <button class="settings-action-button" type="button" onclick={() => onRetryWebLlm?.()}>
              Retry
            </button>
          {:else if providersValue.selectedFallbackProvider.id === "wasm-nmt"}
            <button class="settings-action-button" type="button" onclick={() => onInitializeWasm?.()}>
              Initialize
            </button>
            <button class="settings-action-button" type="button" onclick={() => onRetryWasm?.()}>
              Retry
            </button>
            <button class="settings-action-button" type="button" onclick={() => onClearWasmCaches?.()}>
              Clear cache
            </button>
          {:else if mockTranslationEnabled && providersValue.selectedFallbackProvider.id === "mock"}
            <button class="settings-action-button" type="button" onclick={() => onReselectMockProvider?.()}>
              Re-select provider
            </button>
          {/if}
        </div>
      </article>
    {/if}
  </div>

  <div class="settings-group">
    <SettingsSectionHeader
      title="AI Gateway"
      description="All AI translation and LLM detection requests now resolve through one model-driven gateway backed by models.dev catalog metadata plus local overlays."
    />

    <div class="settings-summary-panel">
      <div class="settings-summary-lines">
        <div class="settings-status-kv-row">
          <span>Catalog source</span>
          <strong>{providersValue.ai.catalog.source}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Catalog updated</span>
          <strong>{formatStoredAt(providersValue.ai.catalog.updatedAt)}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Providers</span>
          <strong>{providersValue.ai.catalog.providerCount}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Models</span>
          <strong>{providersValue.ai.catalog.modelCount}</strong>
        </div>
      </div>

      <div class="settings-status-actions mt-4">
        <button class="settings-action-button" type="button" onclick={() => onRefreshAiCatalog?.()}>
          Refresh catalog
        </button>
      </div>
    </div>

    <datalist id="ai-model-options">
      {#each providersValue.ai.modelOptions as option (option.value)}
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
          value={providersValue.ai.smallModel ?? ""}
          list="ai-model-options"
          placeholder="provider/model"
          onchange={(event) => onAiSmallModelChange?.((event.currentTarget as HTMLInputElement).value)}
        />
      </SettingRow>

      <SettingRow
        label="Enabled providers"
        hint="Optional allowlist. Leave blank to allow all providers except those explicitly disabled."
      >
        <input
          class="settings-input"
          value={providersValue.ai.enabledProviders.join(", ")}
          placeholder="ollama, webllm, openai"
          onchange={(event) => onAiEnabledProvidersChange?.((event.currentTarget as HTMLInputElement).value)}
        />
      </SettingRow>

      <SettingRow
        label="Disabled providers"
        hint="Comma-separated denylist. Disabled providers always win over the enabled allowlist."
      >
        <input
          class="settings-input"
          value={providersValue.ai.disabledProviders.join(", ")}
          placeholder="gateway, lmstudio"
          onchange={(event) => onAiDisabledProvidersChange?.((event.currentTarget as HTMLInputElement).value)}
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
          value={providersValue.ai.retryCount}
          onchange={(event) => onAiRetryCountChange?.(Number((event.currentTarget as HTMLInputElement).value))}
        />
      </SettingRow>

      <SettingRow label="Timeout (ms)" hint="Leave blank to disable gateway timeout enforcement.">
        <input
          class="settings-input"
          type="number"
          min="0"
          step="100"
          value={providersValue.ai.timeoutMs === false ? "" : providersValue.ai.timeoutMs}
          placeholder="1500"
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
          value={providersValue.ai.catalogMaxAgeHours}
          onchange={(event) => onAiCatalogMaxAgeChange?.(Number((event.currentTarget as HTMLInputElement).value))}
        />
      </SettingRow>
    </div>
  </div>

  <div class="settings-group">
    <SettingsSectionHeader
      title="AI Catalog Providers"
      description="Catalog-backed providers combine models.dev metadata, local overlays, custom OpenAI-compatible providers, separate credentials, and separate health snapshots."
    />

    <div class="settings-status-grid">
      {#each providersValue.ai.providers as provider (provider.id)}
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
              label={provider.healthStatus.replace(/-/g, " ")}
              tone={aiStatusTone(provider.healthStatus)}
            />
          </div>

          <div class="settings-status-kv">
            <div class="settings-status-kv-row">
              <span>Resolved status</span>
              <strong>{provider.enabled ? "Enabled" : "Disabled"}</strong>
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
              <strong>{provider.credential.hasApiKey ? provider.credential.apiKeyMasked : "Not configured"}</strong>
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

            {#if provider.isCustom}
              <SettingRow
                label="Label"
                hint="Display label for this custom OpenAI-compatible provider."
              >
                <input
                  class="settings-input"
                  value={getCustomProvider(provider.id)?.label ?? provider.label}
                  onchange={(event) =>
                    onAiCustomProviderChange?.({
                      ...getCustomProvider(provider.id)!,
                      label: (event.currentTarget as HTMLInputElement).value.trim() || provider.id,
                    })}
                />
              </SettingRow>
            {/if}

            {#if provider.transport === "http-api"}
              <SettingRow
                label="Base URL"
                hint="Provider endpoint used by gateway execution and health checks."
              >
                <input
                  class="settings-input"
                  value={provider.baseUrl ?? ""}
                  placeholder="https://api.example.com/v1"
                  onchange={(event) =>
                    provider.isCustom
                      ? onAiCustomProviderChange?.({
                          ...getCustomProvider(provider.id)!,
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
                    provider.isCustom
                      ? onAiCustomProviderChange?.({
                          ...getCustomProvider(provider.id)!,
                          defaultModel: (event.currentTarget as HTMLInputElement).value.trim() || undefined,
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
            <button class="settings-action-button" type="button" onclick={() => onRefreshAiProviderHealth?.(provider.id)}>
              Refresh health
            </button>

            {#if provider.transport === "http-api" && provider.credential.hasApiKey}
              <button class="settings-action-button" type="button" onclick={() => onClearAiProviderApiKey?.(provider.id)}>
                Clear API key
              </button>
            {/if}

            {#if provider.isCustom}
              <button class="settings-action-button" type="button" onclick={() => onRemoveAiCustomProvider?.(provider.id)}>
                Remove provider
              </button>
            {/if}
          </div>
        </article>
      {/each}
    </div>

    <div class="settings-summary-panel">
      <p class="settings-summary-title">Add custom OpenAI-compatible provider</p>
      <div class="settings-control-stack mt-4">
        <input class="settings-input" bind:value={customProviderId} placeholder="Provider ID, for example my-gateway" />
        <input class="settings-input" bind:value={customProviderLabel} placeholder="Display label" />
        <input class="settings-input" bind:value={customProviderBaseUrl} placeholder="https://api.example.com/v1" />
        <input class="settings-input" bind:value={customProviderDefaultModel} placeholder="Default model ID" />
        <button class="settings-action-button" type="button" onclick={handleAddCustomProvider}>
          Save custom provider
        </button>
      </div>
    </div>
  </div>

  <div class="settings-group">
    <SettingsSectionHeader
      title="Provider Details"
      description="Provider-specific controls still live here, but the routing source of truth is now the canonical fallback translation selection."
    />

    <div class="settings-list">
      <SettingRow
        label="Ollama auto detect"
        hint="Allow the settings summary to auto-select the detected model when possible."
      >
        <div class="settings-toggle-cell">
          <ToggleSwitch
            checked={providersValue.ollama.autoDetect}
            onToggle={(value) => onOllamaAutoDetectChange?.(value)}
          />
        </div>
      </SettingRow>
    </div>
  </div>
{:else if variant === "cache" && cacheValue}
  <div class="settings-group">
    <SettingsSectionHeader
      title="Cache Toggles"
      description="Turn core cache layers and warmup behavior on or off without expanding into large card sections."
    />

    <div class="settings-list">
      <SettingRow label="Capability cache" hint="Use storage-backed capability cache as the main page capability snapshot layer.">
        <div class="settings-toggle-cell">
          <ToggleSwitch checked={cacheValue.cacheEnabled} onToggle={(value) => onCacheEnabledChange?.(value)} />
        </div>
      </SettingRow>

      <SettingRow label="Recipe cache" hint="Allow recipe hints to stay cached for future pages.">
        <div class="settings-toggle-cell">
          <ToggleSwitch
            checked={cacheValue.recipeCacheEnabled}
            onToggle={(value) => onRecipeCacheEnabledChange?.(value)}
          />
        </div>
      </SettingRow>

      <SettingRow label="Translation cache" hint="Keep translation results available for repeated page segments.">
        <div class="settings-toggle-cell">
          <ToggleSwitch
            checked={cacheValue.translationCacheEnabled}
            onToggle={(value) => onTranslationCacheEnabledChange?.(value)}
          />
        </div>
      </SettingRow>
    </div>
  </div>

  <div class="settings-group">
    <SettingsSectionHeader
      title="WebLLM Runtime"
      description="Choose a prebuilt WebLLM model, watch model loading progress, and control eager warmup."
    />

    <article class="settings-status-panel">
      <div class="settings-status-header">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <p class="settings-status-title">Browser model</p>
            {#if getSelectedWebllmModel()?.lowResource}
              <span class="settings-status-role">Lightweight</span>
            {/if}
            {#if cacheValue.webllmModel === "SmolLM2-360M-Instruct-q4f16_1-MLC"}
              <span class="settings-status-role">Recommended</span>
            {/if}
          </div>
          <p class="settings-status-copy">
            Current model: {cacheValue.webllmModel}
          </p>
        </div>

        <StatusBadge
          label={cacheValue.webllmState.state.replace(/-/g, " ")}
          tone={aiStatusTone(cacheValue.webllmState.state)}
        />
      </div>

      <div class="settings-status-kv">
        <div class="settings-status-kv-row">
          <span>Runtime model</span>
          <strong>{cacheValue.webllmState.model}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Host</span>
          <strong>{cacheValue.webllmState.host}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Transport</span>
          <strong>{cacheValue.webllmState.transport}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Updated</span>
          <strong>{formatStoredAt(cacheValue.webllmState.updatedAt)}</strong>
        </div>
      </div>

      {#if cacheValue.webllmState.state === "initializing" || cacheValue.webllmState.state === "warming-up"}
        <div class="settings-progress">
          <div class="settings-progress-header">
            <span>{cacheValue.webllmState.progressLabel ?? "Loading WebLLM model..."}</span>
            <strong>{getWebllmProgressPercent(cacheValue.webllmState.progress)}%</strong>
          </div>
          <div class="settings-progress-track" aria-hidden="true">
            <div
              class="settings-progress-bar"
              style={`width: ${getWebllmProgressPercent(cacheValue.webllmState.progress)}%`}
            ></div>
          </div>
          {#if formatElapsed(cacheValue.webllmState.progressElapsedMs)}
            <p class="settings-status-detail">
              {formatElapsed(cacheValue.webllmState.progressElapsedMs)}
            </p>
          {/if}
        </div>
      {:else if cacheValue.webllmState.state === "error" && cacheValue.webllmState.lastError}
        <p class="settings-status-detail">{cacheValue.webllmState.lastError}</p>
      {/if}

      <div class="settings-list mt-4">
        <SettingRow
          label="Model"
          hint="Options are generated from WebLLM prebuiltAppConfig and sorted by VRAM requirement."
        >
          <select
            class="settings-select"
            value={cacheValue.webllmModel}
            onchange={(event) => onWebllmModelChange?.((event.currentTarget as HTMLSelectElement).value)}
          >
            {#each cacheValue.webllmModelOptions as option (option.value)}
              <option value={option.value}>
                {option.label} - {formatVram(option.vram)} - {option.contextWindow} ctx{option.lowResource ? " - low resource" : ""}
              </option>
            {/each}
          </select>
        </SettingRow>

        <SettingRow label="Auto warmup" hint="Unload and initialize the selected model automatically when eager warmup is enabled.">
          <div class="settings-toggle-cell">
            <ToggleSwitch
              checked={cacheValue.webllmAutoWarmup}
              onToggle={(value) => onWebllmAutoWarmupChange?.(value)}
            />
          </div>
        </SettingRow>
      </div>

      <div class="settings-status-actions">
        <button class="settings-action-button" type="button" onclick={() => onInitializeWebLlm?.()}>
          Initialize
        </button>
        <button class="settings-action-button" type="button" onclick={() => onWarmupWebLlm?.()}>
          Warmup
        </button>
        {#if cacheValue.webllmState.state === "error"}
          <button class="settings-action-button" type="button" onclick={() => onRetryWebLlm?.()}>
            Retry
          </button>
        {/if}
      </div>
    </article>
  </div>

  <div class="settings-group">
    <SettingsSectionHeader
      title="Retention Limits"
      description="Compact numeric inputs for cache retention, entry count, health checks, and offline baseline controls."
    />

    <div class="settings-list">
      <SettingRow label="Cache TTL (hours)" hint="Current unified TTL input is wired to recipe cache retention.">
        <input
          class="settings-input"
          type="number"
          min="1"
          step="1"
          value={cacheValue.recipeCacheTtlHours}
          onchange={(event) => onRecipeCacheTtlChange?.(Number((event.currentTarget as HTMLInputElement).value))}
        />
      </SettingRow>

      <SettingRow label="Max entries" hint="Cap for recent cache persistence.">
        <input
          class="settings-input"
          type="number"
          min="10"
          step="10"
          value={cacheValue.maxCacheEntries}
          onchange={(event) => onMaxCacheEntriesChange?.(Number((event.currentTarget as HTMLInputElement).value))}
        />
      </SettingRow>

      <SettingRow
        label="Ollama health check interval (minutes)"
        hint="Persistence only for now; available to future health workflows."
      >
        <input
          class="settings-input"
          type="number"
          min="1"
          step="1"
          value={cacheValue.ollamaHealthCheckIntervalMinutes}
          onchange={(event) => onOllamaHealthCheckIntervalChange?.(Number((event.currentTarget as HTMLInputElement).value))}
        />
      </SettingRow>

      <SettingRow label="WASM NMT enabled" hint="Enable or disable the offline baseline fallback provider.">
        <div class="settings-toggle-cell">
          <ToggleSwitch checked={cacheValue.wasmNmtEnabled} onToggle={(value) => onWasmEnabledChange?.(value)} />
        </div>
      </SettingRow>

      <SettingRow
        label="WASM auto initialize"
        hint="Initialize the offline baseline automatically when the runtime needs it."
      >
        <div class="settings-toggle-cell">
          <ToggleSwitch
            checked={cacheValue.wasmNmtAutoInitialize}
            onToggle={(value) => onWasmAutoInitializeChange?.(value)}
          />
        </div>
      </SettingRow>
    </div>
  </div>

  <div class="settings-group">
    <SettingsSectionHeader
      title="Reset Actions"
      description="These actions clear caches, provider state, or the full settings record without changing layout context."
    />

    <div class="settings-summary-panel">
      <div class="settings-control-stack">
        <button class="settings-action-button" type="button" onclick={() => onResetCapabilityCache?.()}>
          Reset capability cache
        </button>
        <button class="settings-action-button" type="button" onclick={() => onResetRecipeCache?.()}>
          Reset recipe cache
        </button>
        <button class="settings-action-button" type="button" onclick={() => onResetTranslationCache?.()}>
          Reset translation cache
        </button>
        <button class="settings-action-button" type="button" onclick={() => onResetProviderStates?.()}>
          Reset provider states
        </button>
        <button class="settings-action-button" type="button" onclick={() => onResetAllSettings?.()}>
          Reset all settings
        </button>
      </div>
    </div>
  </div>
{/if}
