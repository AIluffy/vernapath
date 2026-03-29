<script lang="ts">
  import type { Snippet } from "svelte";
  import { Description, Field, Label } from "~/components/ui/field/index.js";

  interface Props {
    label: string;
    hint?: string;
    children?: Snippet;
  }

  let { label, hint, children }: Props = $props();
</script>

<Field>
  <Label>{label}</Label>
  {#if hint}
    <Description>{hint}</Description>
  {/if}
  <div>
    {@render children?.()}
  </div>
</Field>
