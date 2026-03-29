<script lang="ts">
  import type { HTMLLabelAttributes } from "svelte/elements";
  import type { WithElementRef } from "bits-ui";
  import { cn } from "~/lib/utils.js";

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WithElementRef<HTMLLabelAttributes> = $props();
</script>

<label
  bind:this={ref}
  class={cn("text-sm font-medium leading-none text-foreground", className)}
  {...restProps}
>
  {@render children?.()}
</label>
