<script lang="ts">
  import type { HTMLSelectAttributes } from "svelte/elements";
  import type { WithElementRef } from "bits-ui";
  import { cn } from "~/lib/utils.js";

  let {
    ref = $bindable(null),
    value = $bindable(),
    class: className,
    children,
    ...restProps
  }: WithElementRef<HTMLSelectAttributes> = $props();
</script>

<select
  bind:this={ref}
  bind:value
  class={cn(
    "border-input bg-background ring-offset-background focus-visible:ring-ring flex h-10 w-full rounded-md border px-3 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50",
    className
  )}
  {...restProps}
>
  {@render children?.()}
</select>
