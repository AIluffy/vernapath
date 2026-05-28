<script lang="ts">
  import Plug from "@lucide/svelte/icons/plug";
  import StatusBadge from "../StatusBadge.svelte";
  import type { ProviderWorkspaceTone } from "../../lib/settings-page-model";

  interface Props {
    providerId: string;
    name: string;
    typeLabel: string;
    statusLabel: string;
    statusTone: ProviderWorkspaceTone;
    modelSummary: string;
    selected: boolean;
    inUse: boolean;
    connectLabel: string;
    connectDisabled?: boolean;
    onSelect: (providerId: string) => void;
    onConnect: (providerId: string, event: MouseEvent) => void | Promise<void>;
  }

  let {
    providerId,
    name,
    typeLabel,
    statusLabel,
    statusTone,
    modelSummary,
    selected,
    inUse,
    connectLabel,
    connectDisabled = false,
    onSelect,
    onConnect,
  }: Props = $props();
</script>

<article class="provider-row" data-active={selected}>
  <button
    class="provider-row-select"
    type="button"
    aria-pressed={selected}
    onclick={() => onSelect(providerId)}
  >
    <span class="provider-row-title-line">
      <span class="provider-row-name">{name}</span>
      {#if inUse}
        <span class="settings-status-role">In use</span>
      {/if}
    </span>
    <span class="provider-row-type">{typeLabel}</span>
    <span class="provider-row-footer">
      <StatusBadge label={statusLabel} tone={statusTone} />
      <span>{modelSummary}</span>
    </span>
  </button>

  {#if connectLabel}
    <button
      class="settings-action-button provider-row-connect"
      type="button"
      disabled={connectDisabled}
      onclick={(event) => onConnect(providerId, event)}
    >
      <Plug />
      {connectLabel}
    </button>
  {/if}
</article>
