<script lang="ts">
  import X from "@lucide/svelte/icons/x";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";
  import type {
    ProviderWorkspaceCardModel,
    ProviderWorkspaceConfigItemModel,
    ProviderWorkspaceModel,
    ProvidersExperimentalModel,
  } from "../../lib/settings-page-model";
  import AiCustomProviderForm from "./AiCustomProviderForm.svelte";
  import ProviderConnectDialog from "./ProviderConnectDialog.svelte";
  import ProviderDetail from "./ProviderDetail.svelte";
  import ProviderList, {
    type ProviderFilter,
    type ProviderListItem,
  } from "./ProviderList.svelte";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];

  interface Props {
    value: ProviderWorkspaceModel;
    customProviders: ProvidersExperimentalModel["customProviders"];
    actions: ProviderWorkspaceActions;
    busy?: boolean;
    i18n?: DashboardTranslator;
  }

  let {
    value,
    customProviders,
    actions,
    busy = false,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
  }: Props = $props();

  let selectedProviderOverride = $state("");
  let search = $state("");
  let filter = $state<ProviderFilter>("all");
  let connectDialogProviderId = $state("");
  let showCustomProviderForm = $state(false);

  const defaultProviderId = $derived(value.selectedProviderId || value.cards[0]?.providerId || "");
  const selectedProviderId = $derived(
    value.cards.some((card) => card.providerId === selectedProviderOverride)
      ? selectedProviderOverride
      : defaultProviderId,
  );
  const selectedItem = $derived(
    value.configItems.find((item) => item.providerId === selectedProviderId) ??
      value.configItems[0] ??
      null,
  );
  const providerListItems = $derived(
    value.cards.filter(matchesProviderQuery).map(toProviderListItem),
  );
  const connectDialogItem = $derived(
    connectDialogProviderId ? findConfigItem(connectDialogProviderId) : null,
  );

  function toFallbackProviderId(providerId: string): TranslationProviderId {
    return providerId as TranslationProviderId;
  }

  function findConfigItem(providerId: string): ProviderWorkspaceConfigItemModel | null {
    return value.configItems.find((item) => item.providerId === providerId) ?? null;
  }

  async function selectProvider(providerId: string) {
    const card = value.cards.find((item) => item.providerId === providerId);
    if (card?.selectable === false) {
      return;
    }

    selectedProviderOverride = providerId;
    await actions.onSelectedProviderChange(toFallbackProviderId(providerId));
  }

  function canDisconnect(card: ProviderWorkspaceCardModel): boolean {
    return (
      card.connected &&
      (card.connectKind === "ai-api-key" || card.connectKind === "fallback-api-key")
    );
  }

  function connectButtonLabel(card: ProviderWorkspaceCardModel): string {
    const item = findConfigItem(card.providerId);
    const runtimeLoad =
      item?.fallbackProvider?.webllmModelLoad ?? item?.fallbackProvider?.wasmNmtModelLoad;
    if (runtimeLoad?.busy) {
      return runtimeLoad.statusLabel;
    }

    if (canDisconnect(card)) {
      return card.disconnectLabel;
    }

    return card.connected ? card.connectLabel : i18n.t("provider.connection.connect");
  }

  function shouldDisableConnectButton(card: ProviderWorkspaceCardModel): boolean {
    const item = findConfigItem(card.providerId);
    const runtimeLoad =
      item?.fallbackProvider?.webllmModelLoad ?? item?.fallbackProvider?.wasmNmtModelLoad;
    if (runtimeLoad?.busy) {
      return true;
    }

    return card.connectKind === "none" || (card.connected && !canDisconnect(card));
  }

  async function handleCardConnect(providerId: string, event: MouseEvent) {
    event.stopPropagation();
    const card = value.cards.find((item) => item.providerId === providerId);
    if (!card) {
      return;
    }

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
      connectDialogProviderId = item.providerId;
    }
  }

  async function handleCustomProviderChange(
    config: Parameters<ProviderWorkspaceActions["onAiCustomProviderChange"]>[0],
  ) {
    await actions.onAiCustomProviderChange(config);
    showCustomProviderForm = false;
  }

  function getProviderTypeLabel(card: ProviderWorkspaceCardModel): string {
    const item = findConfigItem(card.providerId);
    const fallbackProvider = item?.fallbackProvider;

    if (fallbackProvider?.id === "webllm") {
      return i18n.t("settings.provider.localWebGpu");
    }

    if (fallbackProvider?.id === "wasm-nmt") {
      return i18n.t("settings.provider.localWasm");
    }

    if (fallbackProvider?.groupId === "local-llm") {
      return i18n.t("settings.provider.localServerHttp");
    }

    if (fallbackProvider?.groupId === "remote-llm") {
      return i18n.t("settings.provider.cloudLlmHttp");
    }

    if (fallbackProvider?.isRemote) {
      return i18n.t("settings.provider.cloudApi");
    }

    if (item?.aiProvider) {
      return item.aiProvider.transport === "http-api"
        ? i18n.t("settings.provider.cloudModelHttp")
        : i18n.t("settings.provider.localModelRuntime");
    }

    return card.hasFallbackConfig
      ? i18n.t("settings.provider.translationProvider")
      : i18n.t("settings.provider.generic");
  }

  function getProviderModelSummary(card: ProviderWorkspaceCardModel): string {
    const item = findConfigItem(card.providerId);
    const model =
      item?.fallbackProvider?.model ||
      item?.aiProvider?.defaultModel ||
      "";

    return i18n.t("settings.provider.modelSummary", {
      model: model || i18n.t("settings.provider.notConfigured"),
    });
  }

  function matchesProviderFilter(card: ProviderWorkspaceCardModel): boolean {
    if (filter === "all") {
      return true;
    }

    const item = findConfigItem(card.providerId);
    const fallbackProvider = item?.fallbackProvider;
    const groupId = fallbackProvider?.groupId ?? "";

    if (filter === "local") {
      return Boolean(fallbackProvider && !fallbackProvider.isRemote) || groupId.startsWith("local");
    }

    if (filter === "cloud") {
      return Boolean(fallbackProvider?.isRemote) || item?.aiProvider?.transport === "http-api";
    }

    return groupId.includes("llm") || Boolean(item?.aiProvider);
  }

  function matchesProviderQuery(card: ProviderWorkspaceCardModel): boolean {
    if (!matchesProviderFilter(card)) {
      return false;
    }

    const query = search.trim().toLowerCase();
    if (!query) {
      return true;
    }

    const haystack = [
      card.label,
      card.providerId,
      card.description,
      getProviderTypeLabel(card),
      getProviderModelSummary(card),
      ...card.badges,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  }

  function toProviderListItem(card: ProviderWorkspaceCardModel): ProviderListItem {
    return {
      providerId: card.providerId,
      name: card.label,
      description: card.description,
      badges: card.badges,
      typeLabel: getProviderTypeLabel(card),
      statusLabel: card.statusLabel,
      statusTone: card.statusTone,
      modelSummary: getProviderModelSummary(card),
      connected: card.connected,
      inUse: card.isSelectedFallback,
      selectable: card.selectable,
      disabledReason: card.disabledReason,
      connectLabel: connectButtonLabel(card),
      connectDisabled: shouldDisableConnectButton(card),
    };
  }
</script>

<section class="provider-workspace-section">
  {#if value.cards.length === 0}
    <div class="settings-summary-panel">
      <p class="settings-summary-title">{i18n.t("settings.provider.noneAvailable.title")}</p>
      <p class="settings-summary-line">{i18n.t("settings.provider.noneAvailable.copy")}</p>
    </div>
  {:else}
    <div class="provider-workspace-grid">
      <ProviderList
        items={providerListItems}
        {selectedProviderId}
        {search}
        {filter}
        onSearchChange={(value) => (search = value)}
        onFilterChange={(value) => (filter = value)}
        onSelect={selectProvider}
        onConnect={handleCardConnect}
        onAddProvider={() => (showCustomProviderForm = true)}
        {i18n}
      />

      <ProviderDetail
        item={selectedItem}
        {customProviders}
        {actions}
        {busy}
        {i18n}
      />
    </div>
  {/if}
</section>

{#if connectDialogItem}
  {#key `${connectDialogItem.providerId}:${connectDialogItem.connect.kind}`}
    <ProviderConnectDialog
      item={connectDialogItem}
      {actions}
      onClose={() => (connectDialogProviderId = "")}
      {i18n}
    />
  {/key}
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
      aria-label={i18n.t("settings.provider.add")}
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
          <span class="sr-only">{i18n.t("settings.provider.close")}</span>
        </button>
      </div>
      <AiCustomProviderForm onAiCustomProviderChange={handleCustomProviderChange} {i18n} />
    </div>
  </div>
{/if}
