<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title?: string;
    description?: string;
    label?: string;
    hint?: string;
    inset?: boolean;
    children?: Snippet;
  }

  let { title, description, label, hint, inset = false, children }: Props = $props();

  const rowTitle = $derived(title ?? label ?? "");
  const rowDescription = $derived(description ?? hint);
</script>

<div class="setting-row" data-inset={inset}>
  <div class="setting-row-copy">
    <p class="setting-row-label">{rowTitle}</p>
    {#if rowDescription}
      <p class="setting-row-hint">{rowDescription}</p>
    {/if}
  </div>

  <div class="setting-row-control">
    {@render children?.()}
  </div>
</div>
