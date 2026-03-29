<script lang="ts">
  import type { HTMLAttributes } from "svelte/elements";
  import type { WithElementRef } from "bits-ui";
  import { cn } from "~/lib/utils.js";

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: WithElementRef<HTMLAttributes<HTMLParagraphElement>, HTMLParagraphElement> = $props();
</script>

<p
  bind:this={ref}
  class={cn("mt-2 max-w-xl text-sm leading-6 text-muted-foreground", className)}
  {...restProps}
>
  {@render children?.()}
</p>
