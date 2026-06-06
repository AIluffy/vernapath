<script lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import Search from "@lucide/svelte/icons/search";
  import X from "@lucide/svelte/icons/x";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";
  import type {
    TranslationProviderCardModel,
    ProviderWorkspaceCardModel,
    ProviderWorkspaceConfigItemModel,
    ProviderWorkspaceModel,
    ProvidersExperimentalModel,
  } from "../../lib/settings-page-model";
  import SettingSection from "../SettingSection.svelte";
  import AiCustomProviderForm from "./AiCustomProviderForm.svelte";
  import ProviderConnectDialog from "./ProviderConnectDialog.svelte";
  import ProviderDetail from "./ProviderDetail.svelte";
  import ProviderEngineCard from "./ProviderEngineCard.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import type { ProviderFilter } from "./provider-list-groups";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import {
    getProviderCategory,
    getProviderDisplayDescription,
    getProviderDisplayState as resolveProviderDisplayState,
    getProviderModelSummary,
    getProviderTypeLabel,
    matchesProviderFilter as resolveProviderFilterMatch,
    type ProviderDisplayPrimaryAction,
    type ProviderDisplayState,
    type ProviderEngineCategory,
  } from "../../lib/settings-page-provider-display";

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];

  interface ProviderEngineCardView {
    providerId: string;
    name: string;
    description: string;
    typeLabel: string;
    statusLabel: string;
    statusTone: ProviderWorkspaceCardModel["statusTone"];
    selected: boolean;
    category: ProviderEngineCategory;
    issueLabel: string;
    primaryAction: ProviderDisplayPrimaryAction;
    primaryActionLabel: string;
    primaryActionDisabled: boolean;
    primaryActionBusy: boolean;
    primaryActionLoadingLabel: string;
    secondaryActionLabel: string;
  }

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
  let managedProviderId = $state("");
  let managedAccordionValue = $state(["summary"]);
  let showCustomProviderForm = $state(false);
  let submittingProviderId = $state("");
  let submittingAction = $state<ProviderDisplayPrimaryAction | "save-config">(null);

  const defaultProviderId = $derived(value.activeProviderId || value.cards[0]?.providerId || "");
  const activeProviderId = $derived(
    value.cards.some((card) => card.providerId === selectedProviderOverride)
      ? selectedProviderOverride
      : defaultProviderId,
  );
  const managedItem = $derived(managedProviderId ? findConfigItem(managedProviderId) : null);
  const managedCard = $derived(
    managedProviderId
      ? (value.cards.find((card) => card.providerId === managedProviderId) ?? null)
      : null,
  );
  const managedDisplayState = $derived(managedCard ? getProviderDisplayState(managedCard) : null);
  const providerCardViews = $derived(value.cards.map(toProviderEngineCard));
  const filteredProviderCardViews = $derived(
    providerCardViews.filter((card) => matchesProviderQuery(card.providerId)),
  );
  const currentProviderCard = $derived(
    providerCardViews.find((card) => card.providerId === activeProviderId) ??
      providerCardViews[0] ??
      null,
  );
  const localProviderCards = $derived(
    filteredProviderCardViews.filter(
      (card) => card.category === "local" && card.providerId !== activeProviderId,
    ),
  );
  const cloudProviderCards = $derived(
    filteredProviderCardViews.filter(
      (card) => card.category === "cloud" && card.providerId !== activeProviderId,
    ),
  );
  const connectDialogItem = $derived(
    connectDialogProviderId ? findConfigItem(connectDialogProviderId) : null,
  );
  const hasProviderSearchFilter = $derived(Boolean(search.trim()) || filter !== "all");
  const hasProviderSearchResults = $derived(filteredProviderCardViews.length > 0);
  const shouldShowLocalProviderGroup = $derived(
    filter !== "cloud" && (!hasProviderSearchFilter || localProviderCards.length > 0),
  );
  const shouldShowCloudProviderGroup = $derived(
    filter !== "local" && (!hasProviderSearchFilter || cloudProviderCards.length > 0),
  );
  const filters = $derived([
    { id: "all", label: i18n.t("settings.provider.filter.all") },
    { id: "local", label: i18n.t("settings.provider.filter.local") },
    { id: "cloud", label: i18n.t("settings.provider.filter.cloud") },
    { id: "llm", label: i18n.t("settings.provider.filter.llm") },
  ] as const satisfies ReadonlyArray<{ id: ProviderFilter; label: string }>);

  function toTranslationProviderId(providerId: string): TranslationProviderId {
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
    await actions.onActiveProviderChange(toTranslationProviderId(providerId));
  }

  function canDisconnect(card: ProviderWorkspaceCardModel): boolean {
    return (
      card.connected &&
      (card.connectKind === "ai-api-key" || card.connectKind === "translation-api-key")
    );
  }

  function getProviderDisplayState(card: ProviderWorkspaceCardModel): ProviderDisplayState {
    return resolveProviderDisplayState({
      card,
      item: findConfigItem(card.providerId),
      i18n,
    });
  }

  function getPrimaryActionLoadingLabel(action: ProviderDisplayPrimaryAction | "save-config"): string {
    if (action === "connect") {
      return i18n.t("settings.provider.loading.connecting");
    }

    if (action === "enable" || action === "set-default") {
      return i18n.t("settings.provider.loading.enabling");
    }

    if (action === "download-model") {
      return i18n.t("settings.provider.loading.downloading");
    }

    if (action === "save-config") {
      return i18n.t("settings.provider.loading.saving");
    }

    return "";
  }

  function isProviderActionSubmitting(providerId: string, action: ProviderDisplayPrimaryAction): boolean {
    return Boolean(action && submittingProviderId === providerId && submittingAction === action);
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
        await actions.onDisconnectTranslationApiKey(toTranslationProviderId(card.providerId));
      }
      return;
    }

    const item = findConfigItem(card.providerId);
    if (item?.connect.kind && item.connect.kind !== "none") {
      connectDialogProviderId = item.providerId;
    }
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

  async function saveManagedProviderConfig(providerId: string) {
    const item = findConfigItem(providerId);
    const provider = item?.translationProvider;
    if (!provider) {
      return;
    }

    for (const field of provider.configFields) {
      await actions.onProviderConfigFieldChange(
        toTranslationProviderId(providerId),
        field.key,
        field.value,
        Boolean(provider.isActive),
      );
    }
  }

  async function runProviderDisplayAction(
    providerId: string,
    action: ProviderDisplayPrimaryAction | "save-config",
    event: MouseEvent,
  ) {
    if (!action || submittingProviderId) {
      return;
    }

    const card = value.cards.find((item) => item.providerId === providerId);
    if (!card) {
      return;
    }

    if (action === "configure" || action === "view-reason") {
      event.stopPropagation();
      managedAccordionValue = action === "view-reason" ? ["summary", "developer"] : ["summary"];
      managedProviderId = providerId;
      return;
    }

    submittingProviderId = providerId;
    submittingAction = action;
    try {
      if (action === "save-config") {
        await saveManagedProviderConfig(providerId);
        return;
      }

      if (action === "download-model") {
        const item = findConfigItem(providerId);
        if (item?.translationProvider) {
          await handleRuntimeAction(item.translationProvider);
        }
        return;
      }

      if (action === "connect") {
        await handleCardConnect(providerId, event);
        return;
      }

      if (action === "enable" || action === "set-default") {
        await selectProvider(providerId);
      }
    } finally {
      submittingProviderId = "";
      submittingAction = null;
    }
  }

  async function handlePrimaryAction(providerId: string, event: MouseEvent) {
    const card = value.cards.find((item) => item.providerId === providerId);
    if (!card) {
      return;
    }

    const displayState = getProviderDisplayState(card);
    await runProviderDisplayAction(providerId, displayState.primaryAction, event);
  }

  function getManagedPrimaryAction(displayState: ProviderDisplayState | null): ProviderDisplayPrimaryAction | "save-config" {
    if (!displayState || displayState.kind === "current_default" || displayState.kind === "checking") {
      return null;
    }

    if (displayState.kind === "unavailable") {
      return null;
    }

    if (displayState.kind === "needs_config") {
      return "save-config";
    }

    return displayState.primaryAction;
  }

  function getManagedPrimaryActionLabel(action: ProviderDisplayPrimaryAction | "save-config"): string {
    if (action === "save-config") {
      return i18n.t("settings.provider.saveConfig");
    }

    const card = managedCard;
    return card ? getProviderDisplayState(card).primaryActionLabel : "";
  }

  async function handleManagedPrimaryAction(event: MouseEvent) {
    event.stopPropagation();
    const action = getManagedPrimaryAction(managedDisplayState);
    if (managedProviderId && action) {
      await runProviderDisplayAction(managedProviderId, action, event);
    }
  }

  function manageProvider(providerId: string) {
    managedAccordionValue = ["summary"];
    managedProviderId = managedProviderId === providerId ? "" : providerId;
  }

  async function handleCustomProviderChange(
    config: Parameters<ProviderWorkspaceActions["onAiCustomProviderChange"]>[0],
  ) {
    await actions.onAiCustomProviderChange(config);
    showCustomProviderForm = false;
  }

  function matchesProviderQuery(providerId: string): boolean {
    const card = value.cards.find((item) => item.providerId === providerId);
    if (!card) {
      return false;
    }
    const item = findConfigItem(card.providerId);

    if (!resolveProviderFilterMatch({ filter, item })) {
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
      getProviderTypeLabel(item, i18n, { hasTranslationProviderConfig: card.hasTranslationProviderConfig }),
      getProviderModelSummary(item, i18n),
      ...card.badges,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  }

  function toProviderEngineCard(card: ProviderWorkspaceCardModel): ProviderEngineCardView {
    const displayState = getProviderDisplayState(card);
    const item = findConfigItem(card.providerId);

    return {
      providerId: card.providerId,
      name: card.label,
      description: getProviderDisplayDescription(card.providerId, i18n),
      typeLabel: getProviderTypeLabel(item, i18n, { hasTranslationProviderConfig: card.hasTranslationProviderConfig }),
      statusLabel: displayState.label,
      statusTone: displayState.tone,
      selected: card.providerId === activeProviderId,
      category: getProviderCategory({ item }),
      issueLabel: displayState.issueLabel,
      primaryAction: displayState.primaryAction,
      primaryActionLabel: displayState.primaryActionLabel,
      primaryActionDisabled:
        displayState.primaryActionDisabled ||
        (displayState.primaryAction === "download-model" && busy),
      primaryActionBusy: isProviderActionSubmitting(card.providerId, displayState.primaryAction),
      primaryActionLoadingLabel: getPrimaryActionLoadingLabel(displayState.primaryAction),
      secondaryActionLabel: displayState.secondaryActionLabel,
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
    <div class="provider-engine-toolbar">
      <div class="provider-search provider-engine-search">
        <Search />
        <input
          type="search"
          value={search}
          placeholder={i18n.t("settings.provider.search.placeholder")}
          oninput={(event) => (search = (event.currentTarget as HTMLInputElement).value)}
        />
      </div>

      <div class="provider-filter-row" aria-label={i18n.t("settings.provider.filters.aria")}>
        {#each filters as item (item.id)}
          <button
            class="provider-filter-chip"
            data-active={filter === item.id}
            type="button"
            onclick={() => (filter = item.id)}
          >
            {item.label}
          </button>
        {/each}
      </div>

      <button
        class="settings-action-button settings-action-button--secondary provider-add-button provider-engine-add-button"
        type="button"
        onclick={() => (showCustomProviderForm = true)}
      >
        <Plus />
        {i18n.t("settings.provider.add")}
      </button>
    </div>

    <SettingSection
      title={i18n.t("settings.provider.current.title")}
      description={i18n.t("settings.provider.current.description")}
    >
      {#if currentProviderCard}
        <div class="provider-engine-card-list provider-engine-card-list-single">
          <ProviderEngineCard
            {...currentProviderCard}
            onPrimaryAction={handlePrimaryAction}
            onSecondaryAction={manageProvider}
            {i18n}
          />
        </div>
      {/if}
    </SettingSection>

    {#if hasProviderSearchFilter && !hasProviderSearchResults}
      <div class="settings-summary-panel provider-engine-empty-state">
        <p class="settings-summary-title">{i18n.t("settings.provider.noFound.title")}</p>
        <p class="settings-summary-line">{i18n.t("settings.provider.noFound.copy")}</p>
      </div>
    {:else}
      {#if shouldShowLocalProviderGroup}
        <SettingSection
          title={i18n.t("settings.provider.localEngines.title")}
          description={i18n.t("settings.provider.localEngines.description")}
        >
          {#if localProviderCards.length > 0}
            <div class="provider-engine-card-list">
              {#each localProviderCards as card (card.providerId)}
                <ProviderEngineCard
                  {...card}
                  onPrimaryAction={handlePrimaryAction}
                  onSecondaryAction={manageProvider}
                  {i18n}
                />
              {/each}
            </div>
          {:else}
            <div class="settings-summary-panel">
              <p class="settings-summary-title">{i18n.t("settings.provider.noFound.title")}</p>
              <p class="settings-summary-line">{i18n.t("settings.provider.noFound.copy")}</p>
            </div>
          {/if}
        </SettingSection>
      {/if}

      {#if shouldShowCloudProviderGroup}
        <SettingSection
          title={i18n.t("settings.provider.cloudEngines.title")}
          description={i18n.t("settings.provider.cloudEngines.description")}
        >
          {#if cloudProviderCards.length > 0}
            <div class="provider-engine-card-list">
              {#each cloudProviderCards as card (card.providerId)}
                <ProviderEngineCard
                  {...card}
                  onPrimaryAction={handlePrimaryAction}
                  onSecondaryAction={manageProvider}
                  {i18n}
                />
              {/each}
            </div>
          {:else}
            <div class="settings-summary-panel">
              <p class="settings-summary-title">{i18n.t("settings.provider.noFound.title")}</p>
              <p class="settings-summary-line">{i18n.t("settings.provider.noFound.copy")}</p>
            </div>
          {/if}
        </SettingSection>
      {/if}
    {/if}

  {/if}
</section>

{#if managedItem}
  {@const managedPrimaryAction = getManagedPrimaryAction(managedDisplayState)}
  {@const managedPrimaryBusy = Boolean(
    managedPrimaryAction &&
      submittingProviderId === managedItem.providerId &&
      submittingAction === managedPrimaryAction,
  )}
  <div
    class="provider-connect-overlay provider-management-overlay"
    role="presentation"
    onclick={() => (managedProviderId = "")}
  >
    <div
      class="provider-connect-dialog provider-management-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={managedItem.label}
      tabindex="-1"
      onclick={(event) => event.stopPropagation()}
      onkeydown={(event) => event.stopPropagation()}
    >
      <div class="provider-management-toolbar">
        <div class="provider-management-heading">
          <div class="provider-management-title-copy">
            <h2>{managedItem.label}</h2>
            <p>{managedCard ? getProviderDisplayDescription(managedCard.providerId, i18n) : managedItem.description}</p>
          </div>
          {#if managedDisplayState}
            <StatusBadge label={managedDisplayState.label} tone={managedDisplayState.tone} />
          {/if}
        </div>
        <button
          class="settings-action-button settings-action-button--ghost provider-dialog-close-button"
          type="button"
          aria-label={i18n.t("settings.provider.close")}
          onclick={() => (managedProviderId = "")}
        >
          <X />
        </button>
      </div>
      {#if managedPrimaryAction}
        <div class="provider-management-primary-row">
          <button
            class="settings-action-button settings-action-button--primary provider-management-primary-action"
            type="button"
            disabled={managedPrimaryBusy || busy}
            onclick={handleManagedPrimaryAction}
          >
            <Plus />
            {managedPrimaryBusy
              ? getPrimaryActionLoadingLabel(managedPrimaryAction)
              : getManagedPrimaryActionLabel(managedPrimaryAction)}
          </button>
        </div>
      {/if}
      <ProviderDetail
        item={managedItem}
        {customProviders}
        {actions}
        {busy}
        {i18n}
        accordionValue={managedAccordionValue}
      />
    </div>
  </div>
{/if}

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
          class="settings-action-button settings-action-button--ghost provider-dialog-close-button"
          type="button"
          aria-label={i18n.t("settings.provider.close")}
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
