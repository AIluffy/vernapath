<script lang="ts">
  import Bot from "@lucide/svelte/icons/bot";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import HardDrive from "@lucide/svelte/icons/hard-drive";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import X from "@lucide/svelte/icons/x";
  import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
  } from "~/components/ui/accordion/index.js";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";
  import type {
    TranslationProviderCardModel,
    OllamaConnectionModelItem,
    ProviderWorkspaceConfigItemModel,
    ProvidersExperimentalModel,
    WebLlmConnectionModelItem,
  } from "../../lib/settings-page-model";
  import {
    getWasmNmtAutoInitializeKey,
    shouldAutoInitializeWasmNmtProvider,
  } from "../../lib/provider-workspace-auto-load";
  import SettingRow from "../SettingRow.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import {
    formatProviderLanguagePair,
    getProviderEnabledLabel,
    getProviderEnabledTone,
    getProviderEngineTypeSummary,
    getProviderFieldHint,
    getProviderFieldLabel,
    getProviderLanguagePackageLabel,
    getProviderModelStatusLabel,
    getProviderModelStatusTone,
    getProviderNetworkRequirementLabel,
    getProviderRuntimeActionLabel,
    getProviderRuntimeLocationLabel,
    getProviderRuntimeStatusLabel,
    getProviderSelectOptionLabel,
    getProviderStatusDisplayLabel,
    getProviderTypeLabel,
  } from "../../lib/settings-page-provider-display";

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];

  interface Props {
    item: ProviderWorkspaceConfigItemModel | null;
    customProviders: ProvidersExperimentalModel["customProviders"];
    actions: ProviderWorkspaceActions;
    busy?: boolean;
    i18n?: DashboardTranslator;
    accordionValue?: string[];
  }

  let {
    item,
    customProviders,
    actions,
    busy = false,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    accordionValue = ["summary"],
  }: Props = $props();

  let lastWasmNmtAutoInitializeKey = "";
  let webLlmSelectionSubmitting = $state(false);
  let webLlmModelActionSubmitting = $state(false);
  let webLlmCancelSubmitting = $state(false);
  let webLlmRefreshSubmitting = $state(false);
  const localServerConnection = $derived(item?.ollamaConnection ?? item?.lmstudioConnection ?? null);
  const webllmConnection = $derived(item?.webllmConnection ?? null);
  const genericAiProviderConnection = $derived(localServerConnection ? null : item?.aiProvider);
  const shouldAutoInitializeWasmNmt = $derived(shouldAutoInitializeWasmNmtProvider(item, busy));
  const wasmNmtAutoInitializeKey = $derived(getWasmNmtAutoInitializeKey(item, busy));

  function toTranslationProviderId(providerId: string): TranslationProviderId {
    return providerId as TranslationProviderId;
  }

  function didActionSucceed(result: unknown): boolean {
    return result !== false;
  }

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }

  async function handleRuntimeAction(provider: TranslationProviderCardModel) {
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
      toTranslationProviderId(nextItem.providerId),
      fieldKey,
      nextValue,
      Boolean(nextItem.translationProvider?.isActive),
    );
  }

  function selectLocalServerModel(
    nextItem: ProviderWorkspaceConfigItemModel,
    model: OllamaConnectionModelItem,
  ) {
    if (!model.selectable || model.selected) {
      return;
    }

    return updateFallbackField(nextItem, "model", model.name);
  }

  function getSelectedWebLlmModel(): string {
    return webllmConnection?.selectedModel ?? "";
  }

  function isSelectedWebLlmModel(model: WebLlmConnectionModelItem): boolean {
    return model.value === getSelectedWebLlmModel();
  }

  async function selectWebLlmModel(model: WebLlmConnectionModelItem): Promise<boolean> {
    if (!item || !model.selectable) {
      return false;
    }

    if (isSelectedWebLlmModel(model)) {
      return true;
    }

    const result = await updateFallbackField(item, "model", model.value);
    return didActionSucceed(result);
  }

  async function handleWebLlmModelSelect(model: WebLlmConnectionModelItem) {
    if (webLlmSelectionSubmitting || webLlmModelActionSubmitting) {
      return;
    }

    webLlmSelectionSubmitting = true;
    try {
      await selectWebLlmModel(model);
    } finally {
      webLlmSelectionSubmitting = false;
    }
  }

  async function handleWebLlmModelAction(
    model: WebLlmConnectionModelItem,
    event: MouseEvent,
  ) {
    event.stopPropagation();
    if (webLlmModelActionSubmitting || webLlmSelectionSubmitting || !model.action) {
      return;
    }

    webLlmModelActionSubmitting = true;
    try {
      const selected = await selectWebLlmModel(model);
      if (!selected) {
        return;
      }

      if (model.action === "retry") {
        await actions.onRetryWebLlm();
      } else {
        await actions.onInitializeWebLlm();
      }
    } finally {
      webLlmModelActionSubmitting = false;
    }
  }

  async function cancelWebLlmLoad() {
    if (webLlmCancelSubmitting) {
      return;
    }

    webLlmCancelSubmitting = true;
    try {
      await actions.onCancelWebLlm();
    } finally {
      webLlmCancelSubmitting = false;
    }
  }

  async function handleWebLlmStatusRefresh() {
    if (webLlmRefreshSubmitting) {
      return;
    }

    webLlmRefreshSubmitting = true;
    try {
      await actions.onConnectWebLlmRuntime();
    } finally {
      webLlmRefreshSubmitting = false;
    }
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
    <p class="settings-summary-title">{i18n.t("settings.provider.none.title")}</p>
    <p class="settings-summary-line">{i18n.t("settings.provider.none.copy")}</p>
  </section>
{:else}
  <section class="provider-detail">
    <div class="provider-management-info-list">
      <div class="provider-management-info-row">
        <span>{i18n.t("settings.provider.runtimeLocation")}</span>
        <strong>{getProviderRuntimeLocationLabel(item, i18n)}</strong>
      </div>
      <div class="provider-management-info-row">
        <span>{i18n.t("settings.provider.networkRequired")}</span>
        <strong>{getProviderNetworkRequirementLabel(item, i18n)}</strong>
      </div>
      <div class="provider-management-info-row">
        <span>{i18n.t("settings.provider.engineType")}</span>
        <strong>{getProviderEngineTypeSummary(item, i18n)}</strong>
      </div>
      <div class="provider-management-info-row">
        <span>{i18n.t("settings.provider.enabledStatus")}</span>
        <StatusBadge label={getProviderEnabledLabel(item, i18n)} tone={getProviderEnabledTone(item)} />
      </div>
      <div class="provider-management-info-row">
        <span>{i18n.t("settings.provider.languagePackage")}</span>
        <strong>{getProviderLanguagePackageLabel(item, i18n)}</strong>
      </div>
      <div class="provider-management-info-row">
        <span>{i18n.t("settings.provider.modelStatus")}</span>
        <StatusBadge label={getProviderModelStatusLabel(item, i18n)} tone={getProviderModelStatusTone(item)} />
      </div>
    </div>

    <Accordion type="multiple" value={accordionValue} class="provider-detail-accordion">
      <AccordionItem value="summary">
        <AccordionTrigger>{i18n.t("settings.provider.management.common")}</AccordionTrigger>
        <AccordionContent>
          <div class="provider-management-common">
            <div class="provider-detail-copy-block">
              <p>{item.connect.description}</p>
              {#if item.connect.hasCredential && item.connect.credentialMasked}
                <span>{i18n.t("settings.provider.storedCredential", { credential: item.connect.credentialMasked })}</span>
              {/if}
            </div>

            {#if genericAiProviderConnection}
              {@const aiProvider = genericAiProviderConnection}
              <div class="settings-list provider-config-list">
                <SettingRow
                  title={i18n.t("settings.provider.allow.title")}
                  description={i18n.t("settings.provider.allow.description")}
                  inset
                >
                  <div class="settings-toggle-cell">
                    <ToggleSwitch
                      checked={aiProvider.enabled}
                      ariaLabel={getToggleAriaLabel(aiProvider.enabled)}
                      onToggle={(nextValue) =>
                        actions.onAiProviderEnabledChange(aiProvider.id, nextValue)}
                    />
                  </div>
                </SettingRow>

                {#if aiProvider.transport === "http-api"}
                  <SettingRow
                    title={i18n.t("settings.provider.apiKey.title")}
                    description={i18n.t("settings.provider.apiKey.description")}
                    inset
                  >
                    <input
                      class="settings-input"
                      type="password"
                      placeholder={aiProvider.credential.hasApiKey
                        ? i18n.t("settings.provider.apiKey.stored", {
                            key: aiProvider.credential.apiKeyMasked,
                          })
                        : i18n.t("settings.provider.apiKey.enter")}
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

            {#if item.translationProvider?.wasmNmtModelLoad}
              {@const load = item.translationProvider.wasmNmtModelLoad}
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
                          onclick={() => handleRuntimeAction(item.translationProvider!)}
                        >
                          <RefreshCw />
                          {getProviderRuntimeActionLabel(
                            load.actionLabel ?? getProviderRuntimeStatusLabel(item.translationProvider!, i18n),
                            i18n,
                          )}
                        </button>
                      </div>
                    {/if}
                  </div>
                </SettingRow>
              </div>
            {/if}

            {#if item.translationProvider?.webllmModelLoad}
              {@const load = item.translationProvider.webllmModelLoad}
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
                      disabled={webLlmCancelSubmitting}
                      onclick={cancelWebLlmLoad}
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
                      disabled={webLlmRefreshSubmitting}
                      onclick={handleWebLlmStatusRefresh}
                    >
                      <RefreshCw />
                      {i18n.t("settings.provider.refreshStatus")}
                    </button>
                  </div>
                {/if}
              </div>
            {/if}

            {#if localServerConnection}
              {@const localServer = localServerConnection}
              <div class="provider-management-runtime-card">
                <div class="settings-status-header">
                  <div class="min-w-0">
                    <p class="settings-status-title">{i18n.t("settings.provider.localServer")}</p>
                    <p class="settings-status-copy">{localServer.message}</p>
                  </div>
                  <StatusBadge
                    label={localServer.reachable
                      ? i18n.t("settings.provider.serverReachable")
                      : i18n.t("settings.provider.serverNotDetected")}
                    tone={localServer.reachable ? "success" : "neutral"}
                  />
                </div>
                <div class="settings-status-actions ollama-panel-actions">
                  <button
                    class="settings-action-button settings-action-button--secondary"
                    type="button"
                    onclick={() => actions.onRefreshLocalServerModels(localServer.providerId)}
                  >
                    <RefreshCw />
                    {i18n.t("settings.provider.refreshStatus")}
                  </button>
                </div>
              </div>
            {/if}
          </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="advanced">
        <AccordionTrigger>{i18n.t("settings.provider.management.advanced")}</AccordionTrigger>
        <AccordionContent>
          {#if localServerConnection}
            {@const localServer = localServerConnection}
            <div class="ollama-connection-panel">
              <div class="settings-list provider-config-list ollama-config-list">
                <SettingRow
                  title={i18n.t("settings.provider.serverEndpoint.title")}
                  description={localServer.apiEndpointDescription}
                  inset
                >
                  <input
                    class="settings-input"
                    type="url"
                    value={localServer.apiEndpoint}
                    placeholder={localServer.apiEndpointPlaceholder}
                    onchange={(event) =>
                      updateFallbackField(
                        item,
                        "baseUrl",
                        (event.currentTarget as HTMLInputElement).value,
                      )}
                  />
                </SettingRow>

                <SettingRow
                  title={i18n.t("settings.provider.contextWindow.title")}
                  description={i18n.t("settings.provider.contextWindow.description", {
                    min: localServer.contextWindowMin,
                  })}
                  inset
                >
                  <div class="ollama-context-control">
                    <label class="ollama-context-toggle">
                      <ToggleSwitch
                        checked={localServer.contextWindowEnabled}
                        ariaLabel={getToggleAriaLabel(localServer.contextWindowEnabled)}
                        onToggle={(nextValue) =>
                          updateFallbackField(item, "contextWindowEnabled", nextValue)}
                      />
                      <span>{i18n.t("settings.provider.contextWindow.useCustom")}</span>
                    </label>
                    <input
                      class="settings-input"
                      type="number"
                      min={localServer.contextWindowMin}
                      value={String(localServer.contextWindowValue)}
                      disabled={!localServer.contextWindowEnabled}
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
                  <h4>{i18n.t("settings.provider.modelManagement")}</h4>
                  <StatusBadge
                    label={localServer.reachable
                      ? i18n.t("settings.provider.serverReachable")
                      : i18n.t("settings.provider.serverNotDetected")}
                    tone={localServer.reachable ? "success" : "neutral"}
                  />
                </div>

                {#each localServer.modelSections as section (section.id)}
                  <section class="ollama-model-section">
                    <div class="ollama-model-section-header">
                      <span>{section.label} ({section.models.length})</span>
                    </div>
                    {#if section.models.length > 0}
                      <div class="ollama-model-list">
                        {#each section.models as model (model.name)}
                          <article
                            class="ollama-model-row"
                            class:ollama-model-row-selected={model.selected}
                          >
                            <button
                              class="ollama-model-select"
                              type="button"
                              disabled={!model.selectable}
                              aria-pressed={model.selected}
                              onclick={() => selectLocalServerModel(item, model)}
                            >
                              <div class="ollama-model-icon">
                                {#if section.icon === "bot"}
                                  <Bot />
                                {:else}
                                  <HardDrive />
                                {/if}
                              </div>
                              <div class="ollama-model-copy">
                                <strong>{model.name}</strong>
                                <span>{model.sizeVramLabel ?? model.sizeLabel ?? i18n.t("settings.provider.sizeUnavailable")}</span>
                              </div>
                              {#if model.selected}
                                <span class="ollama-model-selected-label">{i18n.t("settings.provider.selected")}</span>
                              {/if}
                            </button>
                            {#if section.showDeleteAction}
                              <button
                                class="settings-action-button settings-action-button--danger ollama-model-delete"
                                type="button"
                                disabled={model.deleteDisabled}
                                title={i18n.t("settings.provider.deleteModelTitle")}
                              >
                                <Trash2 />
                                {i18n.t("settings.provider.delete")}
                              </button>
                            {/if}
                          </article>
                        {/each}
                      </div>
                    {:else}
                      <div class="ollama-model-empty">
                        {#if section.icon === "bot"}
                          <RefreshCw />
                        {:else}
                          <HardDrive />
                        {/if}
                        <span>
                          {localServer.reachable
                            ? section.emptyWhenReachable
                            : section.emptyWhenUnavailable}
                        </span>
                      </div>
                    {/if}
                  </section>
                {/each}

                <div class="settings-status-actions ollama-panel-actions">
                  <button
                    class="settings-action-button settings-action-button--secondary"
                    type="button"
                    onclick={() => actions.onRefreshLocalServerModels(localServer.providerId)}
                  >
                    <RefreshCw />
                    {i18n.t("settings.provider.refreshStatus")}
                  </button>
                  <a
                    class="settings-action-button settings-action-button--ghost"
                    href={localServer.discoverUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink />
                    {i18n.t("settings.provider.discoverModels")}
                  </a>
                </div>
              </div>
            </div>
          {:else if item.translationProvider && item.translationProvider.configFields.length > 0}
            <div class="settings-list provider-config-list">
              {#each item.translationProvider.configFields as field (field.key)}
                <SettingRow
                  title={getProviderFieldLabel(field.key, field.label, i18n)}
                  description={getProviderFieldHint(field.key, field.hint, i18n)}
                  inset
                >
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
                          {field.placeholder ?? i18n.t("settings.provider.selectPlaceholder", { label: getProviderFieldLabel(field.key, field.label, i18n) })}
                        </option>
                      {:else if !(field.selectOptions ?? []).some((option) => option.value === String(field.value ?? ""))}
                        <option value={String(field.value ?? "")}>{String(field.value ?? "")}</option>
                      {/if}
                      {#each field.selectOptions ?? [] as option (option.value)}
                        <option value={option.value}>{getProviderSelectOptionLabel(option.value, option.label, i18n)}</option>
                      {/each}
                    </select>
                  {:else if field.control === "switch"}
                    <div class="settings-toggle-cell">
                      <ToggleSwitch
                        checked={Boolean(field.value)}
                        ariaLabel={getToggleAriaLabel(Boolean(field.value))}
                        onToggle={(nextValue) => updateFallbackField(item, field.key, nextValue)}
                      />
                    </div>
                  {:else if field.control === "textarea"}
                    <textarea
                      class="settings-textarea"
                      rows="4"
                      value={String(field.value ?? "")}
                      placeholder={field.placeholder}
                      onchange={(event) =>
                        updateFallbackField(
                          item,
                          field.key,
                          (event.currentTarget as HTMLTextAreaElement).value,
                        )}
                    ></textarea>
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

          {#if genericAiProviderConnection}
            {@const aiProvider = genericAiProviderConnection}
            {@const customProvider = customProviders[aiProvider.id]}
            <div class="settings-list provider-config-list">
              {#if aiProvider.isCustom && customProvider}
                <SettingRow
                  title={i18n.t("settings.provider.label.title")}
                  description={i18n.t("settings.provider.label.description")}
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
                  title={i18n.t("settings.provider.baseUrl.title")}
                  description={i18n.t("settings.provider.baseUrl.description")}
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
              {/if}
            </div>
          {/if}

          {#if item.translationProvider?.webllmModelLoad && webllmConnection}
            {@const load = item.translationProvider.webllmModelLoad}
            <div class="webllm-model-management">
              <SettingRow
                title={i18n.t("settings.provider.webllmEffectivePrompt.title")}
                description={i18n.t("settings.provider.webllmEffectivePrompt.description")}
                inset
              >
                <textarea
                  class="settings-textarea webllm-effective-prompt"
                  rows="8"
                  readonly
                  value={webllmConnection.effectiveSystemPrompt}
                ></textarea>
              </SettingRow>

              <section class="webllm-model-section">
                <div class="webllm-model-section-header">
                  <span>{i18n.t("settings.provider.browserModels", { count: webllmConnection.models.length })}</span>
                </div>
                {#if webllmConnection.models.length > 0}
                  <div class="webllm-model-list">
                    {#each webllmConnection.models as model (model.value)}
                      <article
                        class="webllm-model-row"
                        class:webllm-model-row-selected={isSelectedWebLlmModel(model)}
                        class:webllm-model-row-disabled={!model.selectable}
                      >
                        <button
                          class="webllm-model-select"
                          type="button"
                          disabled={!model.selectable ||
                            webLlmSelectionSubmitting ||
                            webLlmModelActionSubmitting ||
                            busy ||
                            (load.busy && !model.browserEmbedded)}
                          aria-pressed={isSelectedWebLlmModel(model)}
                          aria-describedby={model.disabledReason || model.disabledHelp
                            ? `webllm-model-disabled-${model.value}`
                            : undefined}
                          title={model.disabledReason}
                          onclick={() => handleWebLlmModelSelect(model)}
                        >
                          <div class="webllm-model-icon">
                            {#if model.icon === "sparkles"}
                              <Sparkles />
                            {:else}
                              <HardDrive />
                            {/if}
                          </div>
                          <div class="webllm-model-copy">
                            <strong>{model.label}</strong>
                            <span>{model.detailLabel}</span>
                          </div>
                          {#if model.browserEmbedded || isSelectedWebLlmModel(model)}
                            <span class="webllm-model-badge-stack">
                              {#if model.browserEmbedded}
                                <span class="webllm-model-selected-label">{model.statusLabel}</span>
                              {/if}
                              {#if isSelectedWebLlmModel(model)}
                                <span class="webllm-model-selected-label">{i18n.t("settings.provider.selected")}</span>
                              {/if}
                            </span>
                          {/if}
                        </button>
                        {#if model.disabledReason || model.disabledHelp}
                          <p
                            class="webllm-model-disabled-help"
                            id={`webllm-model-disabled-${model.value}`}
                          >
                            {#if model.disabledReason}
                              <strong>{model.disabledReason}</strong>
                            {/if}
                            {#if model.disabledHelp}
                              <span>{model.disabledHelp}</span>
                            {/if}
                          </p>
                        {/if}
                        {#if isSelectedWebLlmModel(model) && model.action}
                          <button
                            class="settings-action-button settings-action-button--primary webllm-model-action"
                            type="button"
                            disabled={webLlmSelectionSubmitting ||
                              webLlmModelActionSubmitting ||
                              busy ||
                              load.busy}
                            onclick={(event) => handleWebLlmModelAction(model, event)}
                          >
                            <HardDrive />
                            {model.actionLabel}
                          </button>
                        {/if}
                      </article>
                    {/each}
                  </div>
                {:else}
                  <div class="webllm-model-empty">
                    <HardDrive />
                    <span>{i18n.t("settings.provider.connectWebllmCatalog")}</span>
                  </div>
                {/if}
              </section>

              <p class="webllm-model-detail">{load.detail}</p>
            </div>
          {/if}
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="developer">
        <AccordionTrigger>{i18n.t("settings.provider.management.developer")}</AccordionTrigger>
        <AccordionContent>
          <div class="settings-status-kv provider-config-kv">
            <div class="settings-status-kv-row">
              <span>{i18n.t("settings.provider.status")}</span>
              <strong>{getProviderStatusDisplayLabel(item, i18n)}</strong>
            </div>
            <div class="settings-status-kv-row">
              <span>{i18n.t("settings.provider.connection")}</span>
              <strong>{item.connect.hasCredential ? i18n.t("provider.connection.configured") : item.connect.title}</strong>
            </div>
            {#if item.translationProvider}
              <div class="settings-status-kv-row">
                <span>{i18n.t("settings.provider.class")}</span>
                <strong>{getProviderTypeLabel(item, i18n)}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>{i18n.t("settings.provider.model")}</span>
                <strong>{item.translationProvider.model || i18n.t("settings.provider.notConfigured")}</strong>
              </div>
              <div class="settings-status-kv-row">
                <span>{i18n.t("settings.provider.runtimeDetail")}</span>
                <strong>{item.translationProvider.detail}</strong>
              </div>
            {/if}
            {#if item.aiProvider?.healthError}
              <div class="settings-status-kv-row">
                <span>{i18n.t("settings.provider.healthError")}</span>
                <strong>{item.aiProvider.healthError}</strong>
              </div>
            {/if}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  </section>
{/if}
