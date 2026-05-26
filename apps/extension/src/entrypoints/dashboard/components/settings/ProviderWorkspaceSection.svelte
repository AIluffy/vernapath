<script lang="ts">
  import { tick } from "svelte";
  import { get } from "svelte/store";
  import CheckCircle2 from "@lucide/svelte/icons/check-circle-2";
  import Plug from "@lucide/svelte/icons/plug";
  import Plus from "@lucide/svelte/icons/plus";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import Unplug from "@lucide/svelte/icons/unplug";
  import X from "@lucide/svelte/icons/x";
  import { createVirtualizer } from "@tanstack/svelte-virtual";
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import { DEFAULT_AI_REQUEST_TIMEOUT_MS } from "~/lib/domains/ai/runtime/constants";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";
  import type {
    FallbackProviderCardModel,
    ProviderWorkspaceCardModel,
    ProviderWorkspaceConfigItemModel,
    ProviderWorkspaceModel,
    ProvidersExperimentalModel,
    WasmNmtFallbackModelLoad,
    WebLlmFallbackModelLoad,
  } from "../../lib/settings-page-model";
  import AiCustomProviderForm from "./AiCustomProviderForm.svelte";
  import { aiStatusTone, formatStoredAt, toAiListId } from "./experimental-section-helpers";
  import ProviderConnectDialog from "./ProviderConnectDialog.svelte";

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];
  type StatusTone = "neutral" | "accent" | "success";

  interface Props {
    value: ProviderWorkspaceModel;
    customProviders: ProvidersExperimentalModel["customProviders"];
    actions: ProviderWorkspaceActions;
    busy?: boolean;
  }

  let { value, customProviders, actions, busy = false }: Props = $props();

  let providerListElement = $state<HTMLDivElement | null>(null);
  let configListElement = $state<HTMLDivElement | null>(null);
  let selectedProviderId = $state("");
  let pendingScrollProviderId = $state<string | null>(null);
  let connectDialogItem = $state<ProviderWorkspaceConfigItemModel | null>(null);
  let showCustomProviderForm = $state(false);

  const providerVirtualizer = createVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: 0,
    getScrollElement: () => providerListElement,
    estimateSize: () => 108,
    overscan: 6,
    getItemKey: (index) => value.cards[index]?.providerId ?? index,
    gap: 8,
  });

  const configVirtualizer = createVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: 0,
    getScrollElement: () => configListElement,
    estimateSize: () => 640,
    overscan: 2,
    getItemKey: (index) => value.configItems[index]?.providerId ?? index,
    gap: 12,
  });

  const selectedItem = $derived(
    value.configItems.find((item) => item.providerId === selectedProviderId) ??
      value.configItems[0] ??
      null,
  );

  $effect(() => {
    get(providerVirtualizer).setOptions({
      count: value.cards.length,
      getItemKey: (index) => value.cards[index]?.providerId ?? index,
    });
    get(configVirtualizer).setOptions({
      count: value.configItems.length,
      getItemKey: (index) => value.configItems[index]?.providerId ?? index,
    });
  });

  $effect(() => {
    const nextProviderId = value.selectedProviderId || value.cards[0]?.providerId || "";
    const selectedStillExists = value.cards.some((card) => card.providerId === selectedProviderId);
    if (!selectedProviderId || !selectedStillExists) {
      selectedProviderId = nextProviderId;
    }
  });

  $effect(() => {
    const providerId = pendingScrollProviderId;
    if (!providerId) {
      return;
    }

    const index = value.configItems.findIndex((item) => item.providerId === providerId);
    if (index < 0) {
      pendingScrollProviderId = null;
      return;
    }

    tick().then(() => {
      get(configVirtualizer).scrollToIndex(index, { align: "start" });
      pendingScrollProviderId = null;
    });
  });

  function measureProviderRow(node: HTMLDivElement) {
    get(providerVirtualizer).measureElement(node);

    return {
      update() {
        get(providerVirtualizer).measureElement(node);
      },
      destroy() {
        get(providerVirtualizer).measureElement(null);
      },
    };
  }

  function measureConfigRow(node: HTMLDivElement) {
    get(configVirtualizer).measureElement(node);

    return {
      update() {
        get(configVirtualizer).measureElement(node);
      },
      destroy() {
        get(configVirtualizer).measureElement(null);
      },
    };
  }

  function toFallbackProviderId(providerId: string): TranslationProviderId {
    return providerId as TranslationProviderId;
  }

  function findConfigItem(providerId: string): ProviderWorkspaceConfigItemModel | null {
    return value.configItems.find((item) => item.providerId === providerId) ?? null;
  }

  function selectProvider(providerId: string) {
    selectedProviderId = providerId;
    pendingScrollProviderId = providerId;
  }

  function canDisconnect(card: ProviderWorkspaceCardModel): boolean {
    return (
      card.connected &&
      (card.connectKind === "ai-api-key" || card.connectKind === "fallback-api-key")
    );
  }

  function connectButtonLabel(card: ProviderWorkspaceCardModel): string {
    if (canDisconnect(card)) {
      return card.disconnectLabel;
    }

    return card.connected ? card.connectLabel : "Connect";
  }

  function shouldDisableConnectButton(card: ProviderWorkspaceCardModel): boolean {
    return card.connectKind === "none" || (card.connected && !canDisconnect(card));
  }

  function statusPillClass(tone: ProviderWorkspaceCardModel["statusTone"]): string {
    return `provider-status-pill provider-status-pill-${tone}`;
  }

  async function handleCardConnect(event: MouseEvent, card: ProviderWorkspaceCardModel) {
    event.stopPropagation();
    selectProvider(card.providerId);

    if (canDisconnect(card)) {
      if (card.connectKind === "ai-api-key") {
        await actions.onDisconnectAiProvider(card.providerId);
      } else {
        await actions.onDisconnectFallbackApiKey(toFallbackProviderId(card.providerId));
      }
      return;
    }

    const item = findConfigItem(card.providerId);
    if (item?.connect.kind && item.connect.kind !== "none") {
      connectDialogItem = item;
    }
  }

  async function handleConfigDisconnect(item: ProviderWorkspaceConfigItemModel) {
    if (item.connect.kind === "ai-api-key") {
      await actions.onDisconnectAiProvider(item.providerId);
    } else if (item.connect.kind === "fallback-api-key") {
      await actions.onDisconnectFallbackApiKey(toFallbackProviderId(item.providerId));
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
    item: ProviderWorkspaceConfigItemModel,
    fieldKey: string,
    nextValue: string | boolean,
  ) {
    return actions.onProviderConfigFieldChange(
      toFallbackProviderId(item.providerId),
      fieldKey,
      nextValue,
      Boolean(item.fallbackProvider?.isSelected),
    );
  }

  async function handleCustomProviderChange(
    config: Parameters<ProviderWorkspaceActions["onAiCustomProviderChange"]>[0],
  ) {
    await actions.onAiCustomProviderChange(config);
    showCustomProviderForm = false;
  }
</script>

<section class="provider-workspace-section">
  <div class="settings-group">
    <SettingsSectionHeader
      title="Providers"
      description="Each provider owns its status, fallback settings, gateway policy, catalog config, and connection flow."
    />

    <div class="provider-workspace-toolbar">
      <button
        class="settings-action-button"
        type="button"
        onclick={() => (showCustomProviderForm = true)}
      >
        <Plus />
        Add custom provider
      </button>
    </div>

    {#if value.cards.length === 0}
      <div class="settings-summary-panel">
        <p class="settings-summary-title">No providers available</p>
        <div class="settings-summary-lines">
          <p class="settings-summary-line">No provider configuration is available in this runtime.</p>
        </div>
      </div>
    {:else}
      <div class="provider-workspace-grid">
        <div class="provider-workspace-pane provider-workspace-pane-list">
          <div class="provider-workspace-pane-header">
            <p>Provider list</p>
            <span>{value.cards.length}</span>
          </div>

          <div
            class="provider-virtual-list"
            bind:this={providerListElement}
            role="radiogroup"
            aria-label="Providers"
          >
            <div
              class="provider-virtual-spacer"
              style={`height: ${$providerVirtualizer.getTotalSize()}px;`}
            >
              {#each $providerVirtualizer.getVirtualItems() as virtualRow (virtualRow.key)}
                {@const card = value.cards[virtualRow.index]}
                {#if card}
                  <div
                    class="provider-virtual-row"
                    data-index={virtualRow.index}
                    style={`transform: translateY(${virtualRow.start}px);`}
                    use:measureProviderRow
                  >
                    <div class="provider-card" data-active={selectedProviderId === card.providerId}>
                      <button
                        class="provider-card-select"
                        type="button"
                        role="radio"
                        aria-checked={selectedProviderId === card.providerId}
                        onclick={() => selectProvider(card.providerId)}
                      >
                        <span class="provider-card-radio" aria-hidden="true">
                          {#if selectedProviderId === card.providerId}
                            <span></span>
                          {/if}
                        </span>

                        <span class="provider-card-main">
                          <span class="provider-card-title-row">
                            <span class="provider-card-title">{card.label}</span>
                            {#if card.isSelectedFallback}
                              <span class="settings-status-role">In use</span>
                            {/if}
                          </span>

                          <span class="provider-card-copy">{card.description}</span>

                          <span class="provider-card-meta">
                            <span class={statusPillClass(card.statusTone)}>{card.statusLabel}</span>
                            {#each card.badges.slice(0, 3) as badge (badge)}
                              <span>{badge}</span>
                            {/each}
                          </span>
                        </span>
                      </button>

                      <button
                        class="settings-action-button provider-card-connect"
                        type="button"
                        disabled={shouldDisableConnectButton(card)}
                        onclick={(event) => handleCardConnect(event, card)}
                      >
                        {#if canDisconnect(card)}
                          <Unplug />
                        {:else if card.connected}
                          <CheckCircle2 />
                        {:else}
                          <Plug />
                        {/if}
                        {connectButtonLabel(card)}
                      </button>
                    </div>
                  </div>
                {/if}
              {/each}
            </div>
          </div>
        </div>

        <div class="provider-workspace-pane provider-workspace-pane-config">
          <div class="provider-workspace-pane-header">
            <p>Provider configuration</p>
            {#if selectedItem}
              <span>{selectedItem.label}</span>
            {/if}
          </div>

          <div class="provider-config-virtual-list" bind:this={configListElement}>
            <div
              class="provider-virtual-spacer"
              style={`height: ${$configVirtualizer.getTotalSize()}px;`}
            >
              {#each $configVirtualizer.getVirtualItems() as virtualRow (virtualRow.key)}
                {@const item = value.configItems[virtualRow.index]}
                {#if item}
                  <div
                    class="provider-config-virtual-row"
                    data-index={virtualRow.index}
                    style={`transform: translateY(${virtualRow.start}px);`}
                    use:measureConfigRow
                  >
                    <article
                      class="provider-config-card"
                      data-active={selectedProviderId === item.providerId}
                    >
                      <div class="provider-config-header">
                        <div class="min-w-0">
                          <div class="provider-config-title-row">
                            {#if item.aiProvider?.logoUrl}
                              <img
                                class="provider-config-logo"
                                src={item.aiProvider.logoUrl}
                                alt={`${item.label} logo`}
                              />
                            {/if}
                            <h3>{item.label}</h3>
                            {#if item.fallbackProvider?.isSelected}
                              <span class="settings-status-role">Fallback</span>
                            {/if}
                            {#each item.badges as badge (badge)}
                              <span class="settings-status-role">{badge}</span>
                            {/each}
                          </div>
                          <p class="settings-status-copy">{item.description}</p>
                        </div>

                        <div class="provider-config-header-actions">
                          <StatusBadge label={item.statusLabel} tone={item.statusTone} />
                          {#if item.connect.kind !== "none"}
                            {#if item.connect.hasCredential}
                              {#if item.connect.kind === "ai-api-key" || item.connect.kind === "fallback-api-key"}
                                <button
                                  class="settings-action-button"
                                  type="button"
                                  onclick={() => handleConfigDisconnect(item)}
                                >
                                  <Unplug />
                                  Disconnect
                                </button>
                              {:else}
                                <button class="settings-action-button" type="button" disabled>
                                  <CheckCircle2 />
                                  Connected
                                </button>
                              {/if}
                            {:else}
                              <button
                                class="settings-action-button"
                                type="button"
                                onclick={() => (connectDialogItem = item)}
                              >
                                <Plug />
                                Connect
                              </button>
                            {/if}
                          {/if}
                        </div>
                      </div>

                      {#if item.fallbackProvider}
                        <section class="provider-config-subsection">
                          <div class="provider-config-subtitle-row">
                            <h4>Translation fallback</h4>
                            {#if item.fallbackProvider.isSelected}
                              <StatusBadge label="Selected" tone="accent" />
                            {/if}
                          </div>

                          <div class="settings-status-kv provider-config-kv">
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
                          </div>

                          <p class="settings-status-detail">{item.fallbackProvider.detail}</p>

                          {#if item.fallbackProvider.webllmModelLoad}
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
                                    <div
                                      class="settings-progress-bar"
                                      style={`width: ${load.progressPercent}%`}
                                    ></div>
                                  </div>
                                </div>
                              {:else}
                                <p class="settings-status-detail">{load.detail}</p>
                              {/if}
                            </div>
                          {/if}

                          {#if item.fallbackProvider.wasmNmtModelLoad}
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
                                    <div
                                      class="settings-progress-bar"
                                      style={`width: ${load.progressPercent}%`}
                                    ></div>
                                  </div>
                                </div>
                              {:else}
                                <p class="settings-status-detail">{load.detail}</p>
                              {/if}
                            </div>
                          {/if}

                          <div class="settings-status-actions">
                            <button
                              class="settings-action-button"
                              type="button"
                              disabled={item.fallbackProvider.isSelected || busy}
                              onclick={() =>
                                actions.onSelectedProviderChange(
                                  toFallbackProviderId(item.providerId),
                                )}
                            >
                              <CheckCircle2 />
                              {item.fallbackProvider.isSelected ? "In use" : "Use as fallback"}
                            </button>

                            {#if item.fallbackProvider.id === "ollama"}
                              <button
                                class="settings-action-button"
                                type="button"
                                onclick={() => actions.onTestOllamaConnection()}
                              >
                                <Plug />
                                Test connection
                              </button>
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

                          {#if item.fallbackProvider.configFields.length > 0}
                            <div class="settings-list provider-config-list">
                              {#each item.fallbackProvider.configFields as field (field.key)}
                                <SettingRow label={field.label} hint={field.hint} inset>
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
                                        <option value={String(field.value ?? "")}>
                                          {String(field.value ?? "")}
                                        </option>
                                      {/if}
                                      {#each field.selectOptions ?? [] as option (option.value)}
                                        <option value={option.value}>{option.label}</option>
                                      {/each}
                                    </select>
                                  {:else if field.control === "switch"}
                                    <div class="settings-toggle-cell">
                                      <ToggleSwitch
                                        checked={Boolean(field.value)}
                                        onToggle={(nextValue) =>
                                          updateFallbackField(item, field.key, nextValue)}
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
                        </section>
                      {/if}

                      {#if item.aiGateway}
                        <section class="provider-config-subsection">
                          <div class="provider-config-subtitle-row">
                            <h4>AI Gateway policy</h4>
                            <button
                              class="settings-action-button"
                              type="button"
                              onclick={() => actions.onRefreshAiCatalog()}
                            >
                              <RefreshCw />
                              Refresh catalog
                            </button>
                          </div>

                          <div class="settings-status-kv provider-config-kv">
                            <div class="settings-status-kv-row">
                              <span>Catalog source</span>
                              <strong>{item.aiGateway.catalogSource}</strong>
                            </div>
                            <div class="settings-status-kv-row">
                              <span>Catalog updated</span>
                              <strong>{formatStoredAt(item.aiGateway.catalogUpdatedAt)}</strong>
                            </div>
                            <div class="settings-status-kv-row">
                              <span>Providers</span>
                              <strong>{item.aiGateway.providerCount}</strong>
                            </div>
                            <div class="settings-status-kv-row">
                              <span>Models</span>
                              <strong>{item.aiGateway.modelCount}</strong>
                            </div>
                          </div>

                          <datalist id="provider-workspace-ai-model-options">
                            {#each item.aiGateway.modelOptions as option (option.value)}
                              <option value={option.value}>{option.label}</option>
                            {/each}
                          </datalist>

                          <div class="settings-list provider-config-list">
                            <SettingRow
                              label="Small model"
                              hint="Used first for structured detection. Leave blank to fall back to the default model."
                              inset
                            >
                              <input
                                class="settings-input"
                                value={item.aiGateway.smallModel ?? ""}
                                list="provider-workspace-ai-model-options"
                                placeholder="provider/model"
                                onchange={(event) =>
                                  actions.onAiSmallModelChange(
                                    (event.currentTarget as HTMLInputElement).value,
                                  )}
                              />
                            </SettingRow>

                            <SettingRow
                              label="Enabled providers"
                              hint="Optional allowlist. Leave blank to allow all providers except those explicitly disabled."
                              inset
                            >
                              <input
                                class="settings-input"
                                value={item.aiGateway.enabledProviders.join(", ")}
                                placeholder="ollama, webllm, openai"
                                onchange={(event) =>
                                  actions.onAiEnabledProvidersChange(
                                    (event.currentTarget as HTMLInputElement).value,
                                  )}
                              />
                            </SettingRow>

                            <SettingRow
                              label="Disabled providers"
                              hint="Comma-separated denylist. Disabled providers always win over the enabled allowlist."
                              inset
                            >
                              <input
                                class="settings-input"
                                value={item.aiGateway.disabledProviders.join(", ")}
                                placeholder="gateway, lmstudio"
                                onchange={(event) =>
                                  actions.onAiDisabledProvidersChange(
                                    (event.currentTarget as HTMLInputElement).value,
                                  )}
                              />
                            </SettingRow>

                            <SettingRow
                              label="Retry count"
                              hint="Transport/runtime retries per candidate before the gateway moves on to the next model."
                              inset
                            >
                              <input
                                class="settings-input"
                                type="number"
                                min="0"
                                max="10"
                                step="1"
                                value={item.aiGateway.retryCount}
                                onchange={(event) =>
                                  actions.onAiRetryCountChange(
                                    Number((event.currentTarget as HTMLInputElement).value),
                                  )}
                              />
                            </SettingRow>

                            <SettingRow
                              label="Timeout (ms)"
                              hint="Leave blank to disable gateway timeout enforcement."
                              inset
                            >
                              <input
                                class="settings-input"
                                type="number"
                                min="0"
                                step="100"
                                value={item.aiGateway.timeoutMs === false ? "" : item.aiGateway.timeoutMs}
                                placeholder={String(DEFAULT_AI_REQUEST_TIMEOUT_MS)}
                                onchange={(event) => {
                                  const nextValue = (
                                    event.currentTarget as HTMLInputElement
                                  ).value.trim();
                                  return actions.onAiTimeoutChange(
                                    nextValue ? Number(nextValue) : false,
                                  );
                                }}
                              />
                            </SettingRow>

                            <SettingRow
                              label="Catalog max age (hours)"
                              hint="Maximum age for cached models.dev metadata before refresh."
                              inset
                            >
                              <input
                                class="settings-input"
                                type="number"
                                min="1"
                                step="1"
                                value={item.aiGateway.catalogMaxAgeHours}
                                onchange={(event) =>
                                  actions.onAiCatalogMaxAgeChange(
                                    Number((event.currentTarget as HTMLInputElement).value),
                                  )}
                              />
                            </SettingRow>
                          </div>
                        </section>
                      {/if}

                      {#if item.aiProvider}
                        {@const aiProvider = item.aiProvider}
                        {@const customProvider = customProviders[aiProvider.id]}
                        <section class="provider-config-subsection">
                          <div class="provider-config-subtitle-row">
                            <h4>AI model provider</h4>
                            <StatusBadge
                              label={aiProvider.healthStatus.replace(/-/g, " ")}
                              tone={aiStatusTone(aiProvider.healthStatus)}
                            />
                          </div>

                          <div class="settings-status-kv provider-config-kv">
                            <div class="settings-status-kv-row">
                              <span>Resolved status</span>
                              <strong>{aiProvider.enabled ? "Enabled" : "Disabled"}</strong>
                            </div>
                            <div class="settings-status-kv-row">
                              <span>Default model</span>
                              <strong>{aiProvider.defaultModel ?? "Unset"}</strong>
                            </div>
                            <div class="settings-status-kv-row">
                              <span>Health checked</span>
                              <strong>{formatStoredAt(aiProvider.healthCheckedAt)}</strong>
                            </div>
                            <div class="settings-status-kv-row">
                              <span>Credential</span>
                              <strong>
                                {aiProvider.credential.hasApiKey
                                  ? aiProvider.credential.apiKeyMasked
                                  : "Not configured"}
                              </strong>
                            </div>
                          </div>

                          {#if aiProvider.healthError}
                            <p class="settings-status-detail">{aiProvider.healthError}</p>
                          {/if}

                          <div class="settings-list provider-config-list">
                            <SettingRow
                              label="Allow provider"
                              hint="Updates the gateway allow/deny lists without touching credentials."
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
                                label="Label"
                                hint="Display label for this custom OpenAI-compatible provider."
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
                                label="Base URL"
                                hint="Provider endpoint used by gateway execution and health checks."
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
                                          baseUrl: (
                                            event.currentTarget as HTMLInputElement
                                          ).value.trim(),
                                        })
                                      : actions.onAiProviderBaseUrlChange(
                                          aiProvider.id,
                                          (event.currentTarget as HTMLInputElement).value,
                                        )}
                                />
                              </SettingRow>
                            {/if}

                            <SettingRow
                              label="Provider default model"
                              hint="Optional provider-level default used when the ordered model chain is empty."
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
                                            (
                                              event.currentTarget as HTMLInputElement
                                            ).value.trim() || undefined,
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

                            {#if aiProvider.transport === "http-api"}
                              <SettingRow
                                label="API key"
                                hint="Secrets are stored separately from provider config. Enter a new key to replace the current one."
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

                          <div class="provider-model-inventory">
                            <p class="settings-summary-title">Model inventory</p>
                            <p class="settings-summary-line">
                              {aiProvider.availableModels.length > 0
                                ? aiProvider.availableModels.join(", ")
                                : "No discovered models yet. Manual model entry is still allowed."}
                            </p>
                          </div>

                          <div class="settings-status-actions">
                            <button
                              class="settings-action-button"
                              type="button"
                              onclick={() => actions.onRefreshAiProviderHealth(aiProvider.id)}
                            >
                              <RefreshCw />
                              Refresh health
                            </button>

                            {#if aiProvider.transport === "http-api" && aiProvider.credential.hasApiKey}
                              <button
                                class="settings-action-button"
                                type="button"
                                onclick={() => actions.onDisconnectAiProvider(aiProvider.id)}
                              >
                                <Unplug />
                                Clear API key
                              </button>
                            {/if}

                            {#if aiProvider.isCustom}
                              <button
                                class="settings-action-button"
                                type="button"
                                onclick={() => actions.onRemoveAiCustomProvider(aiProvider.id)}
                              >
                                <Trash2 />
                                Remove provider
                              </button>
                            {/if}
                          </div>
                        </section>
                      {/if}
                    </article>
                  </div>
                {/if}
              {/each}
            </div>
          </div>

        </div>
      </div>
    {/if}
  </div>
</section>

{#if connectDialogItem}
  <ProviderConnectDialog
    item={connectDialogItem}
    {actions}
    onClose={() => (connectDialogItem = null)}
  />
{/if}

{#if showCustomProviderForm}
  <div
    class="provider-connect-overlay"
    role="presentation"
    onclick={() => (showCustomProviderForm = false)}
  >
    <div
      class="provider-connect-dialog provider-custom-provider-dialog"
      role="dialog"
      aria-modal="true"
      aria-label="Add custom OpenAI-compatible provider"
      tabindex="-1"
      onclick={(event) => event.stopPropagation()}
      onkeydown={(event) => event.stopPropagation()}
    >
      <div class="provider-connect-toolbar">
        <span></span>
        <button
          class="settings-action-button provider-dialog-close-button"
          type="button"
          onclick={() => (showCustomProviderForm = false)}
        >
          <X />
          <span class="sr-only">Close</span>
        </button>
      </div>
      <AiCustomProviderForm onAiCustomProviderChange={handleCustomProviderChange} />
    </div>
  </div>
{/if}
