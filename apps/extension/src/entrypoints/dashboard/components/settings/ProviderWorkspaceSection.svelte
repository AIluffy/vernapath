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

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];

  interface Props {
    value: ProviderWorkspaceModel;
    providerSettings: ProvidersExperimentalModel;
    customProviders: ProvidersExperimentalModel["customProviders"];
    actions: ProviderWorkspaceActions;
    busy?: boolean;
  }

  let { value, providerSettings, customProviders, actions, busy = false }: Props = $props();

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

    return card.connected ? card.connectLabel : "Connect";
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
      return "Browser local · WebGPU";
    }

    if (fallbackProvider?.id === "wasm-nmt") {
      return "Browser local · WASM";
    }

    if (fallbackProvider?.groupId === "local-llm") {
      return "Local server · HTTP API";
    }

    if (fallbackProvider?.groupId === "remote-llm") {
      return "Cloud LLM · HTTP API";
    }

    if (fallbackProvider?.isRemote) {
      return "Cloud API";
    }

    if (item?.aiProvider) {
      return item.aiProvider.transport === "http-api"
        ? "Cloud model · HTTP API"
        : "Local model runtime";
    }

    return card.hasFallbackConfig ? "Translation provider" : "Provider";
  }

  function getProviderModelSummary(card: ProviderWorkspaceCardModel): string {
    const item = findConfigItem(card.providerId);
    const model =
      item?.fallbackProvider?.model ||
      item?.aiProvider?.defaultModel ||
      "";

    return `Model: ${model || "Not configured"}`;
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
      connectLabel: connectButtonLabel(card),
      connectDisabled: shouldDisableConnectButton(card),
    };
  }
</script>

<section class="provider-workspace-section">
  {#if value.cards.length === 0}
    <div class="settings-summary-panel">
      <p class="settings-summary-title">No providers available</p>
      <p class="settings-summary-line">No provider configuration is available in this runtime.</p>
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
      />

      <ProviderDetail
        item={selectedItem}
        {providerSettings}
        {customProviders}
        {actions}
        {busy}
        onOpenConnect={(item) => (connectDialogProviderId = item.providerId)}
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
