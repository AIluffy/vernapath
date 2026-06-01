<script lang="ts">
  import Bot from "@lucide/svelte/icons/bot";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import HardDrive from "@lucide/svelte/icons/hard-drive";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Trash2 from "@lucide/svelte/icons/trash-2";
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
    OllamaConnectionModelItem,
    ProviderWorkspaceConfigItemModel,
    ProvidersExperimentalModel,
    WasmNmtFallbackModelLoad,
    WebLlmFallbackModelLoad,
  } from "../../lib/settings-page-model";
  import {
    getWasmNmtAutoInitializeKey,
    shouldAutoInitializeWasmNmtProvider,
  } from "../../lib/provider-workspace-auto-load";
  import SettingRow from "../SettingRow.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];
  type StatusTone = "neutral" | "accent" | "success";

  interface Props {
    item: ProviderWorkspaceConfigItemModel | null;
    customProviders: ProvidersExperimentalModel["customProviders"];
    actions: ProviderWorkspaceActions;
    busy?: boolean;
  }

  let {
    item,
    customProviders,
    actions,
    busy = false,
  }: Props = $props();

  const defaultAccordionValue = ["overview", "connection"];
  let lastWasmNmtAutoInitializeKey = "";
  const showModelSection = $derived(Boolean(item?.fallbackProvider?.webllmModelLoad));
  const genericAiProviderConnection = $derived(item?.ollamaConnection ? null : item?.aiProvider);
  const shouldAutoInitializeWasmNmt = $derived(shouldAutoInitializeWasmNmtProvider(item, busy));
  const wasmNmtAutoInitializeKey = $derived(getWasmNmtAutoInitializeKey(item, busy));

  function toFallbackProviderId(providerId: string): TranslationProviderId {
    return providerId as TranslationProviderId;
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
    nextValue: string | boolean | number,
  ) {
    return actions.onProviderConfigFieldChange(
      toFallbackProviderId(nextItem.providerId),
      fieldKey,
      nextValue,
      Boolean(nextItem.fallbackProvider?.isSelected),
    );
  }

  function selectOllamaModel(
    nextItem: ProviderWorkspaceConfigItemModel,
    model: OllamaConnectionModelItem,
  ) {
    if (!model.selectable || model.selected) {
      return;
    }

    return updateFallbackField(nextItem, "model", model.name);
  }

  $effect(() => {
    if (
      !shouldAutoInitializeWasmNmt ||
      !wasmNmtAutoInitializeKey ||
      wasmNmtAutoInitializeKey === lastWasmNmtAutoInitializeKey
    ) {
      return;
    }

    lastWasmNmtAutoInitializeKey = wasmNmtAutoInitializeKey;
    void actions.onInitializeWasm();
  });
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
        <h2>{item.label}</h2>
        <p>{item.description}</p>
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
                <span>Model</span>
                <strong>{item.fallbackProvider.model || "Not configured"}</strong>
              </div>
            {/if}
          </div>

        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="connection">
        <AccordionTrigger>Connection</AccordionTrigger>
        <AccordionContent>
          {#if item.ollamaConnection}
            {@const ollama = item.ollamaConnection}
            <div class="ollama-connection-panel">
              <div class="settings-list provider-config-list ollama-config-list">
                <SettingRow
                  title="Server API endpoint"
                  description="Ollama server API endpoint. The extension stores the server root internally."
                  inset
                >
                  <input
                    class="settings-input"
                    type="url"
                    value={ollama.apiEndpoint}
                    placeholder="http://localhost:11434/api"
                    onchange={(event) =>
                      updateFallbackField(
                        item,
                        "baseUrl",
                        (event.currentTarget as HTMLInputElement).value,
                      )}
                  />
                </SettingRow>

                <SettingRow
                  title="Context window size"
                  description={`Custom context window size in tokens. Minimum: ${ollama.contextWindowMin}.`}
                  inset
                >
                  <div class="ollama-context-control">
                    <label class="ollama-context-toggle">
                      <ToggleSwitch
                        checked={ollama.contextWindowEnabled}
                        onToggle={(nextValue) =>
                          updateFallbackField(item, "contextWindowEnabled", nextValue)}
                      />
                      <span>Use custom context window</span>
                    </label>
                    <input
                      class="settings-input"
                      type="number"
                      min={ollama.contextWindowMin}
                      value={String(ollama.contextWindowValue)}
                      disabled={!ollama.contextWindowEnabled}
                      onchange={(event) =>
                        updateFallbackField(
                          item,
                          "contextWindow",
                          Number((event.currentTarget as HTMLInputElement).value),
                        )}
                    />
                  </div>
                </SettingRow>
              </div>

              <div class="ollama-model-management">
                <div class="provider-config-subtitle-row">
                  <h4>Model management</h4>
                  <StatusBadge
                    label={ollama.reachable ? "Server reachable" : "Server not detected"}
                    tone={ollama.reachable ? "success" : "neutral"}
                  />
                </div>

                <section class="ollama-model-section">
                  <div class="ollama-model-section-header">
                    <span>Running models ({ollama.runningModels.length})</span>
                  </div>
                  {#if ollama.runningModels.length > 0}
                    <div class="ollama-model-list">
                      {#each ollama.runningModels as model (model.name)}
                        <article
                          class="ollama-model-row"
                          class:ollama-model-row-selected={model.selected}
                        >
                          <button
                            class="ollama-model-select"
                            type="button"
                            disabled={!model.selectable}
                            aria-pressed={model.selected}
                            onclick={() => selectOllamaModel(item, model)}
                          >
                            <div class="ollama-model-icon"><Bot /></div>
                            <div class="ollama-model-copy">
                              <strong>{model.name}</strong>
                              <span>{model.sizeVramLabel ?? model.sizeLabel ?? "Size unavailable"}</span>
                            </div>
                            {#if model.selected}
                              <span class="ollama-model-selected-label">Selected</span>
                            {/if}
                          </button>
                        </article>
                      {/each}
                    </div>
                  {:else}
                    <div class="ollama-model-empty">
                      <RefreshCw />
                      <span>
                        {ollama.reachable
                          ? "Ollama is connected, but no models are currently running."
                          : "Start Ollama and refresh status to inspect running models."}
                      </span>
                    </div>
                  {/if}
                </section>

                <section class="ollama-model-section">
                  <div class="ollama-model-section-header">
                    <span>Downloaded models ({ollama.downloadedModels.length})</span>
                  </div>
                  {#if ollama.downloadedModels.length > 0}
                    <div class="ollama-model-list">
                      {#each ollama.downloadedModels as model (model.name)}
                        <article
                          class="ollama-model-row"
                          class:ollama-model-row-selected={model.selected}
                        >
                          <button
                            class="ollama-model-select"
                            type="button"
                            disabled={!model.selectable}
                            aria-pressed={model.selected}
                            onclick={() => selectOllamaModel(item, model)}
                          >
                            <div class="ollama-model-icon"><HardDrive /></div>
                            <div class="ollama-model-copy">
                              <strong>{model.name}</strong>
                              <span>{model.sizeLabel ?? "Size unavailable"}</span>
                            </div>
                            {#if model.selected}
                              <span class="ollama-model-selected-label">Selected</span>
                            {/if}
                          </button>
                          <button
                            class="settings-action-button ollama-model-delete"
                            type="button"
                            disabled={model.deleteDisabled}
                            title="Model deletion is not enabled in this panel yet."
                          >
                            <Trash2 />
                            Delete
                          </button>
                        </article>
                      {/each}
                    </div>
                  {:else}
                    <div class="ollama-model-empty">
                      <HardDrive />
                      <span>No downloaded models were reported by Ollama.</span>
                    </div>
                  {/if}
                </section>

                <div class="settings-status-actions ollama-panel-actions">
                  <button
                    class="settings-action-button"
                    type="button"
                    onclick={() => actions.onRefreshOllamaModels()}
                  >
                    <RefreshCw />
                    Refresh status
                  </button>
                  <a
                    class="settings-action-button"
                    href={ollama.discoverUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink />
                    Discover more models
                  </a>
                </div>
              </div>
            </div>
          {:else}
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
              {:else if load.action}
                <div class="settings-status-actions">
                  <button
                    class="settings-action-button"
                    type="button"
                    disabled={busy}
                    onclick={() => handleRuntimeAction(item.fallbackProvider!)}
                  >
                    <RefreshCw />
                    {load.actionLabel}
                  </button>
                </div>
              {/if}
            </div>
          {/if}

          {#if genericAiProviderConnection}
            {@const aiProvider = genericAiProviderConnection}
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

      {#if showModelSection}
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
                {/if}
              </div>
            {/if}

          </AccordionContent>
        </AccordionItem>
      {/if}
    </Accordion>
  </section>
{/if}
