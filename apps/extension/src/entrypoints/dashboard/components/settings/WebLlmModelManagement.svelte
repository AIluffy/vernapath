<script lang="ts">
  import HardDrive from "@lucide/svelte/icons/hard-drive";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import type {
    ProviderWorkspaceConfigItemModel,
    WebLlmConnectionModel,
    WebLlmConnectionModelItem,
  } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import SettingRow from "../SettingRow.svelte";

  interface Props {
    item: ProviderWorkspaceConfigItemModel;
    webllmConnection: WebLlmConnectionModel;
    busy?: boolean;
    selectionSubmitting?: boolean;
    modelActionSubmitting?: boolean;
    i18n?: DashboardTranslator;
    isSelectedModel: (model: WebLlmConnectionModelItem) => boolean;
    onModelSelect: (model: WebLlmConnectionModelItem) => void | Promise<void>;
    onModelAction: (
      model: WebLlmConnectionModelItem,
      event: MouseEvent,
    ) => void | Promise<void>;
  }

  let {
    item,
    webllmConnection,
    busy = false,
    selectionSubmitting = false,
    modelActionSubmitting = false,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    isSelectedModel,
    onModelSelect,
    onModelAction,
  }: Props = $props();
  const load = $derived(item.translationProvider?.webllmModelLoad ?? null);
</script>

{#if load}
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
              class:webllm-model-row-selected={isSelectedModel(model)}
              class:webllm-model-row-disabled={!model.selectable}
            >
              <button
                class="webllm-model-select"
                type="button"
                disabled={!model.selectable ||
                  selectionSubmitting ||
                  modelActionSubmitting ||
                  busy ||
                  (load.busy && !model.browserEmbedded)}
                aria-pressed={isSelectedModel(model)}
                aria-describedby={model.disabledReason || model.disabledHelp
                  ? `webllm-model-disabled-${model.value}`
                  : undefined}
                title={model.disabledReason}
                onclick={() => onModelSelect(model)}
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
                {#if model.browserEmbedded || isSelectedModel(model)}
                  <span class="webllm-model-badge-stack">
                    {#if model.browserEmbedded}
                      <span class="webllm-model-selected-label">{model.statusLabel}</span>
                    {/if}
                    {#if isSelectedModel(model)}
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
              {#if isSelectedModel(model) && model.action}
                <button
                  class="settings-action-button settings-action-button--primary webllm-model-action"
                  type="button"
                  disabled={selectionSubmitting ||
                    modelActionSubmitting ||
                    busy ||
                    load.busy}
                  onclick={(event) => onModelAction(model, event)}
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
