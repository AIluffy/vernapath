<script lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import type { ProviderWorkspaceTone } from "../../lib/settings-page-model";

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
    connectLabel: string;
    connectDisabled?: boolean;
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
    connectLabel,
    connectDisabled = false,
    onSelect,
    onConnect,
  }: Props = $props();

  const providerSelectLabel = $derived(
    `Use ${name} provider. ${description}. ${typeLabel}. ${statusLabel}. ${modelSummary}${
      inUse ? ". In use" : ""
    }`,
  );

  function handleSelectChange() {
    if (!selected) {
      return onSelect(providerId);
    }
  }

  function handleConnectClick(event: MouseEvent) {
    event.stopPropagation();
    return onConnect(providerId, event);
  }
</script>

<article class="provider-row" data-active={selected}>
  <label class="provider-row-body">
    <input
      class="provider-row-radio"
      type="radio"
      name="provider-row-selection"
      checked={selected}
      aria-label={providerSelectLabel}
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
        {#if !connected && connectLabel === "Connect"}
          <Plus />
        {/if}
        {connectLabel}
      </button>
    </div>
  {/if}
</article>
