<script lang="ts">
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
  } from "~/components/ui/accordion/index.js";
  import type {
    ProviderWorkspaceConfigItemModel,
    ProvidersExperimentalModel,
  } from "../../lib/settings-page-model";
  import {
    createProviderDetailRuntimeController,
    type ProviderWorkspaceActions,
  } from "../../lib/provider-detail-runtime-controller.svelte";
  import SettingRow from "../SettingRow.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import {
    getProviderFieldHint,
    getProviderFieldLabel,
    getProviderSelectOptionLabel,
  } from "../../lib/settings-page-provider-display";
  import LocalServerAdvancedPanel from "./LocalServerAdvancedPanel.svelte";
  import ProviderDeveloperDetails from "./ProviderDeveloperDetails.svelte";
  import ProviderManagementFacts from "./ProviderManagementFacts.svelte";
  import WasmNmtRuntimePanel from "./WasmNmtRuntimePanel.svelte";
  import WebLlmModelManagement from "./WebLlmModelManagement.svelte";
  import WebLlmRuntimePanel from "./WebLlmRuntimePanel.svelte";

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
  const controller = createProviderDetailRuntimeController(() => ({ item, actions, busy }));

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }
</script>

{#if !item}
  <section class="provider-detail-empty">
    <p class="settings-summary-title">{i18n.t("settings.provider.none.title")}</p>
    <p class="settings-summary-line">{i18n.t("settings.provider.none.copy")}</p>
  </section>
{:else}
  <section class="provider-detail">
    <ProviderManagementFacts {item} {i18n} />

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

            {#if controller.genericAiProviderConnection}
              {@const aiProvider = controller.genericAiProviderConnection}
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
              <WasmNmtRuntimePanel
                {item}
                provider={item.translationProvider}
                {busy}
                {i18n}
                onRuntimeAction={controller.handleRuntimeAction}
              />
            {/if}

            {#if item.translationProvider?.webllmModelLoad}
              <WebLlmRuntimePanel
                {item}
                cancelSubmitting={controller.webLlmCancelSubmitting}
                refreshSubmitting={controller.webLlmRefreshSubmitting}
                {i18n}
                onCancel={controller.cancelWebLlmLoad}
                onRefreshStatus={controller.handleWebLlmStatusRefresh}
              />
            {/if}

            {#if controller.localServerConnection}
              {@const localServer = controller.localServerConnection}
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
          {#if controller.localServerConnection}
            <LocalServerAdvancedPanel
              {item}
              localServer={controller.localServerConnection}
              {actions}
              {i18n}
              {getToggleAriaLabel}
              onFieldChange={controller.updateFallbackField}
              onModelSelect={controller.selectLocalServerModel}
            />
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
                        controller.updateFallbackField(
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
                        onToggle={(nextValue) => controller.updateFallbackField(item, field.key, nextValue)}
                      />
                    </div>
                  {:else if field.control === "textarea"}
                    <textarea
                      class="settings-textarea"
                      rows="4"
                      value={String(field.value ?? "")}
                      placeholder={field.placeholder}
                      onchange={(event) =>
                        controller.updateFallbackField(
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
                        controller.updateFallbackField(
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

          {#if controller.genericAiProviderConnection}
            {@const aiProvider = controller.genericAiProviderConnection}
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

          {#if item.translationProvider?.webllmModelLoad && controller.webllmConnection}
            <WebLlmModelManagement
              {item}
              webllmConnection={controller.webllmConnection}
              {busy}
              selectionSubmitting={controller.webLlmSelectionSubmitting}
              modelActionSubmitting={controller.webLlmModelActionSubmitting}
              {i18n}
              isSelectedModel={controller.isSelectedWebLlmModel}
              onModelSelect={controller.handleWebLlmModelSelect}
              onModelAction={controller.handleWebLlmModelAction}
            />
          {/if}
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="developer">
        <AccordionTrigger>{i18n.t("settings.provider.management.developer")}</AccordionTrigger>
        <AccordionContent>
          <ProviderDeveloperDetails {item} {i18n} />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  </section>
{/if}
