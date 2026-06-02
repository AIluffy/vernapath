<script lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import type { ProviderWorkspaceTone } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    providerId: string;
    name: string;
    description: string;
    badges: string[];
    typeLabel: string;
    statusLabel: string;
    statusTone: ProviderWorkspaceTone;
    modelSummary: string;
    connected: boolean;
    selected: boolean;
    inUse: boolean;
    selectable: boolean;
    disabledReason?: string;
    connectLabel: string;
    connectDisabled?: boolean;
    i18n?: DashboardTranslator;
    onSelect: (providerId: string) => void | Promise<void>;
    onConnect: (providerId: string, event: MouseEvent) => void | Promise<void>;
  }

  let {
    providerId,
    name,
    description,
    typeLabel,
    statusLabel,
    modelSummary,
    connected,
    selected,
    inUse,
    selectable = true,
    disabledReason,
    connectLabel,
    connectDisabled = false,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onSelect,
    onConnect,
  }: Props = $props();

  const providerSelectLabel = $derived(
    i18n.t("settings.provider.selectAria", {
      name,
      description,
      type: typeLabel,
      status: statusLabel,
      model: modelSummary,
      inUse: inUse ? i18n.t("settings.provider.inUse") : "",
    }),
  );

  function handleSelectChange() {
    if (selectable && !selected) {
      return onSelect(providerId);
    }
  }

  function handleConnectClick(event: MouseEvent) {
    event.stopPropagation();
    return onConnect(providerId, event);
  }
</script>

<article class="provider-row" data-active={selected} data-disabled={!selectable}>
  <label class="provider-row-body">
    <input
      class="provider-row-radio"
      type="radio"
      name="provider-row-selection"
      checked={selected}
      disabled={!selectable}
      aria-label={providerSelectLabel}
      aria-describedby={disabledReason ? `provider-row-disabled-${providerId}` : undefined}
      onchange={handleSelectChange}
    />
    <span class="provider-row-name">{name}</span>
  </label>

  {#if connectLabel}
    <div class="provider-row-action">
      <button
        class="settings-action-button provider-row-connect"
        type="button"
        data-connected={connected}
        disabled={connectDisabled}
        onclick={handleConnectClick}
      >
        {#if !connected && connectLabel === i18n.t("provider.connection.connect")}
          <Plus />
        {/if}
        {connectLabel}
      </button>
    </div>
  {/if}

  {#if disabledReason}
    <p class="provider-row-disabled-reason" id={`provider-row-disabled-${providerId}`}>
      {disabledReason}
    </p>
  {/if}
</article>
