<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title?: string;
    description?: string;
    label?: string;
    hint?: string;
    meta?: Snippet;
    control?: Snippet;
    inset?: boolean;
    disabled?: boolean;
    danger?: boolean;
    children?: Snippet;
  }

  let {
    title,
    description,
    label,
    hint,
    meta,
    control,
    inset = false,
    disabled = false,
    danger = false,
    children,
  }: Props = $props();

  const rowTitle = $derived(title ?? label ?? "");
  const rowDescription = $derived(description ?? hint);
</script>

<div class="setting-row" data-inset={inset} data-disabled={disabled} data-danger={danger}>
  <div class="setting-row-copy">
    <p class="setting-row-label">{rowTitle}</p>
    {#if rowDescription}
      <p class="setting-row-hint">{rowDescription}</p>
    {/if}
    {#if meta}
      <div class="setting-row-meta">
        {@render meta()}
      </div>
    {/if}
  </div>

  <div class="setting-row-control">
    {#if control}
      {@render control()}
    {:else}
      {@render children?.()}
    {/if}
  </div>
</div>
