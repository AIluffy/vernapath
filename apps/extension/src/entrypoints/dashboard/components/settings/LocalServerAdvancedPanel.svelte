<script lang="ts">
  import Bot from "@lucide/svelte/icons/bot";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import HardDrive from "@lucide/svelte/icons/hard-drive";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import type {
    LocalServerConnectionModel,
    OllamaConnectionModelItem,
    ProviderWorkspaceConfigItemModel,
  } from "../../lib/settings-page-model";
  import type { ProviderWorkspaceActions } from "../../lib/provider-detail-runtime-controller.svelte";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import SettingRow from "../SettingRow.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";

  interface Props {
    item: ProviderWorkspaceConfigItemModel;
    localServer: LocalServerConnectionModel;
    actions: ProviderWorkspaceActions;
    i18n?: DashboardTranslator;
    getToggleAriaLabel: (checked: boolean) => string;
    onFieldChange: (
      item: ProviderWorkspaceConfigItemModel,
      fieldKey: string,
      value: string | boolean | number,
    ) => unknown;
    onModelSelect: (
      item: ProviderWorkspaceConfigItemModel,
      model: OllamaConnectionModelItem,
    ) => unknown;
  }

  let {
    item,
    localServer,
    actions,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    getToggleAriaLabel,
    onFieldChange,
    onModelSelect,
  }: Props = $props();
</script>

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
          onFieldChange(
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
            onToggle={(nextValue) => onFieldChange(item, "contextWindowEnabled", nextValue)}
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
            onFieldChange(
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
                  onclick={() => onModelSelect(item, model)}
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
