<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import type { WithElementRef } from "bits-ui";
  import { cn } from "~/lib/utils.js";

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
  bind:this={ref}
  class={cn(
    "flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 py-8 text-center",
    className
  )}
  {...restProps}
>
  {@render children?.()}
</div>
