<script lang="ts">
  import CheckCircle2 from "@lucide/svelte/icons/check-circle-2";
  import Plug from "@lucide/svelte/icons/plug";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import Unplug from "@lucide/svelte/icons/unplug";
  import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
  } from "~/components/ui/accordion/index.js";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";
  import type {
    FallbackProviderCardModel,
    ProviderWorkspaceConfigItemModel,
    ProvidersExperimentalModel,
    WasmNmtFallbackModelLoad,
    WebLlmFallbackModelLoad,
  } from "../../lib/settings-page-model";
  import SettingRow from "../SettingRow.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import AiGatewaySettingsSection from "./AiGatewaySettingsSection.svelte";
  import { aiStatusTone, formatStoredAt, toAiListId } from "./experimental-section-helpers";

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];
  type StatusTone = "neutral" | "accent" | "success";

  interface Props {
    item: ProviderWorkspaceConfigItemModel | null;
    providerSettings: ProvidersExperimentalModel;
    customProviders: ProvidersExperimentalModel["customProviders"];
    actions: ProviderWorkspaceActions;
    busy?: boolean;
    onOpenConnect: (item: ProviderWorkspaceConfigItemModel) => void;
  }

  let {
    item,
    providerSettings,
    customProviders,
    actions,
    busy = false,
    onOpenConnect,
  }: Props = $props();

  const defaultAccordionValue = ["overview", "connection"];

  function toFallbackProviderId(providerId: string): TranslationProviderId {
    return providerId as TranslationProviderId;
  }

  function canDisconnect(nextItem: ProviderWorkspaceConfigItemModel): boolean {
    return (
      nextItem.connect.hasCredential &&
      (nextItem.connect.kind === "ai-api-key" || nextItem.connect.kind === "fallback-api-key")
    );
  }

  function connectButtonLabel(nextItem: ProviderWorkspaceConfigItemModel): string {
    if (canDisconnect(nextItem)) {
      return "Disconnect";
    }

    return nextItem.connect.hasCredential ? "Connected" : nextItem.connect.primaryLabel;
  }

  async function handleConfigDisconnect(nextItem: ProviderWorkspaceConfigItemModel) {
    if (nextItem.connect.kind === "ai-api-key") {
      await actions.onDisconnectAiProvider(nextItem.providerId);
    } else if (nextItem.connect.kind === "fallback-api-key") {
      await actions.onDisconnectFallbackApiKey(toFallbackProviderId(nextItem.providerId));
    }
  }

  function webLlmTone(status: WebLlmFallbackModelLoad["status"]): StatusTone {
    if (status === "ready") {
      return "success";
    }

    return status === "unsupported" || status === "error" ? "neutral" : "accent";
  }

  function wasmNmtTone(status: WasmNmtFallbackModelLoad["status"]): StatusTone {
    if (status === "ready") {
      return "success";
    }

    return status === "unsupported" || status === "error" ? "neutral" : "accent";
  }

  async function handleRuntimeAction(provider: FallbackProviderCardModel) {
    if (provider.webllmModelLoad?.action === "retry") {
      await actions.onRetryWebLlm();
    } else if (provider.webllmModelLoad?.action === "initialize") {
      await actions.onInitializeWebLlm();
    }

    if (provider.wasmNmtModelLoad?.action === "retry") {
      await actions.onRetryWasm();
    } else if (provider.wasmNmtModelLoad?.action === "initialize") {
      await actions.onInitializeWasm();
    }
  }

  function updateFallbackField(
    nextItem: ProviderWorkspaceConfigItemModel,
    fieldKey: string,
    nextValue: string | boolean,
  ) {
    return actions.onProviderConfigFieldChange(
      toFallbackProviderId(nextItem.providerId),
      fieldKey,
      nextValue,
      Boolean(nextItem.fallbackProvider?.isSelected),
    );
  }
</script>

{#if !item}
  <section class="provider-detail-empty">
    <p class="settings-summary-title">No provider selected</p>
    <p class="settings-summary-line">Choose a provider to review connection and model settings.</p>
  </section>
{:else}
  <section class="provider-detail">
    <header class="provider-detail-header">
      <div class="min-w-0">
        <div class="provider-detail-title-row">
          {#if item.aiProvider?.logoUrl}
            <img class="provider-config-logo" src={item.aiProvider.logoUrl} alt={`${item.label} logo`} />
          {/if}
          <h2>{item.label}</h2>
          {#if item.fallbackProvider?.isSelected}
            <span class="settings-status-role">Fallback</span>
          {/if}
        </div>
        <p>{item.description}</p>
      </div>

      <div class="provider-detail-actions">
        <StatusBadge label={item.statusLabel} tone={item.statusTone} />
        {#if item.fallbackProvider}
          <button
            class="settings-action-button"
            type="button"
            disabled={item.fallbackProvider.isSelected || busy}
            onclick={() => actions.onSelectedProviderChange(toFallbackProviderId(item.providerId))}
          >
            <CheckCircle2 />
            {item.fallbackProvider.isSelected ? "Enabled" : "Enable"}
          </button>
        {/if}
        {#if item.connect.kind !== "none"}
          {#if canDisconnect(item)}
            <button
              class="settings-action-button"
              type="button"
              onclick={() => handleConfigDisconnect(item)}
            >
              <Unplug />
              Disconnect
            </button>
          {:else}
            <button
              class="settings-action-button"
              type="button"
              disabled={item.connect.hasCredential}
              onclick={() => onOpenConnect(item)}
            >
              <Plug />
              {connectButtonLabel(item)}
            </button>
          {/if}
        {/if}
        {#if item.fallbackProvider?.id === "ollama"}
          <button class="settings-action-button" type="button" onclick={() => actions.onTestOllamaConnection()}>
            <Plug />
            Test connection
          </button>
        {/if}
      </div>
    </header>

    <Accordion type="multiple" value={defaultAccordionValue} class="provider-detail-accordion">
      <AccordionItem value="overview">
        <AccordionTrigger>Overview</AccordionTrigger>
        <AccordionContent>
          <div class="settings-status-kv provider-config-kv">
            <div class="settings-status-kv-row">
              <span>Status</span>
              <strong>{item.statusLabel}</strong>
            </div>
            <div class="settings-status-kv-row">
              <span>Connection</span>
              <strong>{item.connect.hasCredential ? "Configured" : item.connect.title}</strong>
            </div>
            {#if item.fallbackProvider}
              <div class="settings-status-kv-row">
                <span>Class</span>
                <strong>{item.fallbackProvider.providerClass}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Transport</span>
                <strong>{item.fallbackProvider.transport ?? "Not configured"}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>Model</span>
                <strong>{item.fallbackProvider.model || "Not configured"}</strong>
              </div>
            {/if}
          </div>

          {#if item.fallbackProvider}
            <p class="settings-status-detail">{item.fallbackProvider.detail}</p>
          {/if}
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="connection">
        <AccordionTrigger>Connection</AccordionTrigger>
        <AccordionContent>
          <div class="provider-detail-copy-block">
            <p>{item.connect.description}</p>
            {#if item.connect.hasCredential && item.connect.credentialMasked}
              <span>Stored credential: {item.connect.credentialMasked}</span>
            {/if}
          </div>

          {#if item.fallbackProvider && item.fallbackProvider.configFields.length > 0}
            <div class="settings-list provider-config-list">
              {#each item.fallbackProvider.configFields as field (field.key)}
                <SettingRow title={field.label} description={field.hint} inset>
                  {#if field.control === "select"}
                    <select
                      class="settings-input"
                      value={String(field.value ?? "")}
                      onchange={(event) =>
                        updateFallbackField(
                          item,
                          field.key,
                          (event.currentTarget as HTMLSelectElement).value,
                        )}
                    >
                      {#if !String(field.value ?? "")}
                        <option value="" disabled>
                          {field.placeholder ?? `Select ${field.label}`}
                        </option>
                      {:else if !(field.selectOptions ?? []).some((option) => option.value === String(field.value ?? ""))}
                        <option value={String(field.value ?? "")}>{String(field.value ?? "")}</option>
                      {/if}
                      {#each field.selectOptions ?? [] as option (option.value)}
                        <option value={option.value}>{option.label}</option>
                      {/each}
                    </select>
                  {:else if field.control === "switch"}
                    <div class="settings-toggle-cell">
                      <ToggleSwitch
                        checked={Boolean(field.value)}
                        onToggle={(nextValue) => updateFallbackField(item, field.key, nextValue)}
                      />
                    </div>
                  {:else}
                    <input
                      class="settings-input"
                      type={field.type === "url" ? "url" : "text"}
                      value={String(field.value ?? "")}
                      placeholder={field.placeholder}
                      onchange={(event) =>
                        updateFallbackField(
                          item,
                          field.key,
                          (event.currentTarget as HTMLInputElement).value,
                        )}
                    />
                  {/if}
                </SettingRow>
              {/each}
            </div>
          {/if}

          {#if item.aiProvider}
            {@const aiProvider = item.aiProvider}
            {@const customProvider = customProviders[aiProvider.id]}
            <div class="settings-list provider-config-list">
              <SettingRow
                title="Allow provider"
                description="Updates the gateway allow and deny lists without touching credentials."
                inset
              >
                <div class="settings-toggle-cell">
                  <ToggleSwitch
                    checked={aiProvider.enabled}
                    onToggle={(nextValue) =>
                      actions.onAiProviderEnabledChange(aiProvider.id, nextValue)}
                  />
                </div>
              </SettingRow>

              {#if aiProvider.isCustom && customProvider}
                <SettingRow
                  title="Label"
                  description="Display label for this custom OpenAI-compatible provider."
                  inset
                >
                  <input
                    class="settings-input"
                    value={customProvider.label ?? aiProvider.label}
                    onchange={(event) =>
                      actions.onAiCustomProviderChange({
                        ...customProvider,
                        label:
                          (event.currentTarget as HTMLInputElement).value.trim() ||
                          aiProvider.id,
                      })}
                  />
                </SettingRow>
              {/if}

              {#if aiProvider.transport === "http-api"}
                <SettingRow
                  title="Base URL"
                  description="Provider endpoint used by gateway execution and health checks."
                  inset
                >
                  <input
                    class="settings-input"
                    value={aiProvider.baseUrl ?? ""}
                    placeholder="https://api.example.com/v1"
                    onchange={(event) =>
                      aiProvider.isCustom && customProvider
                        ? actions.onAiCustomProviderChange({
                            ...customProvider,
                            baseUrl: (event.currentTarget as HTMLInputElement).value.trim(),
                          })
                        : actions.onAiProviderBaseUrlChange(
                            aiProvider.id,
                            (event.currentTarget as HTMLInputElement).value,
                          )}
                  />
                </SettingRow>

                <SettingRow
                  title="API key"
                  description="Secrets are stored separately from provider config. Enter a new key to replace the current one."
                  inset
                >
                  <input
                    class="settings-input"
                    type="password"
                    placeholder={aiProvider.credential.hasApiKey
                      ? `Stored (${aiProvider.credential.apiKeyMasked})`
                      : "Enter API key"}
                    onchange={(event) =>
                      actions.onConnectAiProviderApiKey(
                        aiProvider.id,
                        (event.currentTarget as HTMLInputElement).value,
                      )}
                  />
                </SettingRow>
              {/if}
            </div>
          {/if}
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="gateway-policy">
        <AccordionTrigger>Gateway policy</AccordionTrigger>
        <AccordionContent>
          <AiGatewaySettingsSection
            value={providerSettings}
            onRefreshAiCatalog={() => {
              void actions.onRefreshAiCatalog();
            }}
            onAiSmallModelChange={(value) => {
              void actions.onAiSmallModelChange(value);
            }}
            onAiEnabledProvidersChange={(value) => {
              void actions.onAiEnabledProvidersChange(value);
            }}
            onAiDisabledProvidersChange={(value) => {
              void actions.onAiDisabledProvidersChange(value);
            }}
            onAiRetryCountChange={(value) => {
              void actions.onAiRetryCountChange(value);
            }}
            onAiTimeoutChange={(value) => {
              void actions.onAiTimeoutChange(value);
            }}
            onAiCatalogMaxAgeChange={(value) => {
              void actions.onAiCatalogMaxAgeChange(value);
            }}
          />
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="model">
        <AccordionTrigger>Model</AccordionTrigger>
        <AccordionContent>
          {#if item.fallbackProvider?.webllmModelLoad}
            {@const load = item.fallbackProvider.webllmModelLoad}
            <div class="provider-runtime-panel">
              <div class="settings-status-header">
                <div class="min-w-0">
                  <p class="settings-status-title">Browser local model</p>
                  <p class="settings-status-copy">{load.model}</p>
                </div>
                <StatusBadge label={load.statusLabel} tone={webLlmTone(load.status)} />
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
              {:else}
                <p class="settings-status-detail">{load.detail}</p>
              {/if}
            </div>
          {/if}

          {#if item.fallbackProvider?.wasmNmtModelLoad}
            {@const load = item.fallbackProvider.wasmNmtModelLoad}
            <div class="provider-runtime-panel">
              <div class="settings-status-header">
                <div class="min-w-0">
                  <p class="settings-status-title">WASM NMT pair</p>
                  <p class="settings-status-copy">{load.pairLabel}</p>
                </div>
                <StatusBadge label={load.statusLabel} tone={wasmNmtTone(load.status)} />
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
              {:else}
                <p class="settings-status-detail">{load.detail}</p>
              {/if}
            </div>
          {/if}

          {#if item.aiProvider}
            {@const aiProvider = item.aiProvider}
            {@const customProvider = customProviders[aiProvider.id]}
            <div class="settings-list provider-config-list">
              <SettingRow
                title="Provider default model"
                description="Optional provider-level default used when the ordered model chain is empty."
                inset
              >
                <div>
                  <input
                    class="settings-input"
                    value={aiProvider.defaultModel ?? ""}
                    list={toAiListId(aiProvider.id)}
                    placeholder="provider/model or model"
                    onchange={(event) =>
                      aiProvider.isCustom && customProvider
                        ? actions.onAiCustomProviderChange({
                            ...customProvider,
                            defaultModel:
                              (event.currentTarget as HTMLInputElement).value.trim() || undefined,
                          })
                        : actions.onAiProviderDefaultModelChange(
                            aiProvider.id,
                            (event.currentTarget as HTMLInputElement).value,
                          )}
                  />
                  <datalist id={toAiListId(aiProvider.id)}>
                    {#each aiProvider.models as model (model.value)}
                      <option value={model.value}>{model.label}</option>
                    {/each}
                  </datalist>
                </div>
              </SettingRow>
            </div>

            <div class="provider-model-inventory">
              <p class="settings-summary-title">Model inventory</p>
              <p class="settings-summary-line">
                {aiProvider.availableModels.length > 0
                  ? aiProvider.availableModels.join(", ")
                  : "No discovered models yet. Manual model entry is still allowed."}
              </p>
            </div>
          {/if}
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="fallback">
        <AccordionTrigger>Fallback behavior</AccordionTrigger>
        <AccordionContent>
          {#if item.fallbackProvider}
            <div class="settings-status-actions">
              <button
                class="settings-action-button"
                type="button"
                disabled={item.fallbackProvider.isSelected || busy}
                onclick={() => actions.onSelectedProviderChange(toFallbackProviderId(item.providerId))}
              >
                <CheckCircle2 />
                {item.fallbackProvider.isSelected ? "In use" : "Use as fallback"}
              </button>

              {#if item.fallbackProvider.id === "ollama"}
                <button
                  class="settings-action-button"
                  type="button"
                  onclick={() => actions.onRefreshOllamaModels()}
                >
                  <RefreshCw />
                  Refresh models
                </button>
              {/if}

              {#if item.fallbackProvider.webllmModelLoad?.action || item.fallbackProvider.wasmNmtModelLoad?.action}
                <button
                  class="settings-action-button"
                  type="button"
                  disabled={busy}
                  onclick={() => handleRuntimeAction(item.fallbackProvider!)}
                >
                  <RefreshCw />
                  {item.fallbackProvider.webllmModelLoad?.actionLabel ??
                    item.fallbackProvider.wasmNmtModelLoad?.actionLabel}
                </button>
              {/if}

              {#if item.fallbackProvider.wasmNmtModelLoad}
                <button
                  class="settings-action-button"
                  type="button"
                  onclick={() => actions.onClearWasmCaches()}
                >
                  <Trash2 />
                  Clear cache
                </button>
              {/if}
            </div>
          {:else}
            <p class="settings-summary-line">This provider is not available as a translation fallback.</p>
          {/if}
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="privacy">
        <AccordionTrigger>Privacy</AccordionTrigger>
        <AccordionContent>
          <div class="settings-status-kv provider-config-kv">
            <div class="settings-status-kv-row">
              <span>Text location</span>
              <strong>{item.fallbackProvider?.isRemote ? "Remote provider" : "Local or browser runtime"}</strong>
            </div>
            <div class="settings-status-kv-row">
              <span>Credential</span>
              <strong>{item.connect.hasCredential ? "Stored separately" : "Not configured"}</strong>
            </div>
            {#if item.aiProvider}
              <div class="settings-status-kv-row">
                <span>Health checked</span>
                <strong>{formatStoredAt(item.aiProvider.healthCheckedAt)}</strong>
              </div>
            {/if}
          </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="advanced">
        <AccordionTrigger>Advanced</AccordionTrigger>
        <AccordionContent>
          {#if item.aiProvider}
            <div class="provider-config-subtitle-row">
              <h4>AI model provider</h4>
              <StatusBadge
                label={item.aiProvider.healthStatus.replace(/-/g, " ")}
                tone={aiStatusTone(item.aiProvider.healthStatus)}
              />
            </div>
            {#if item.aiProvider.healthError}
              <p class="settings-status-detail">{item.aiProvider.healthError}</p>
            {/if}
            <div class="settings-status-actions">
              <button
                class="settings-action-button"
                type="button"
                onclick={() => actions.onRefreshAiProviderHealth(item.aiProvider!.id)}
              >
                <RefreshCw />
                Refresh health
              </button>

              {#if item.aiProvider.transport === "http-api" && item.aiProvider.credential.hasApiKey}
                <button
                  class="settings-action-button"
                  type="button"
                  onclick={() => actions.onDisconnectAiProvider(item.aiProvider!.id)}
                >
                  <Unplug />
                  Clear API key
                </button>
              {/if}

              {#if item.aiProvider.isCustom}
                <button
                  class="settings-action-button"
                  type="button"
                  onclick={() => actions.onRemoveAiCustomProvider(item.aiProvider!.id)}
                >
                  <Trash2 />
                  Remove provider
                </button>
              {/if}
            </div>
          {/if}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  </section>
{/if}
