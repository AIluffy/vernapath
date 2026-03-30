<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    hint?: string;
    inset?: boolean;
    children?: Snippet;
  }

  let { label, hint, inset = false, children }: Props = $props();
</script>

<div class="setting-row" data-inset={inset}>
  <div class="setting-row-copy">
    <p class="setting-row-label">{label}</p>
    {#if hint}
      <p class="setting-row-hint">{hint}</p>
    {/if}
  </div>

  <div class="setting-row-control">
    {@render children?.()}
  </div>
</div>
