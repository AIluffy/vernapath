<script lang="ts">
  import type { Snippet } from "svelte";
  import { Button } from "~/components/ui/button/index.js";

  interface Props {
    type?: "button" | "submit";
    disabled?: boolean;
    fullWidth?: boolean;
    onclick?: (event: MouseEvent) => void;
    children?: Snippet;
  }

  let {
    type = "button",
    disabled = false,
    fullWidth = false,
    onclick,
    children,
  }: Props = $props();
</script>

<Button
  variant="outline"
  class={fullWidth ? "w-full" : ""}
  {type}
  {disabled}
  {onclick}
>
  {@render children?.()}
</Button>
