<script lang="ts">
	import { Drawer as DrawerPrimitive } from "vaul-svelte";
	import type { Snippet } from "svelte";

	let { children, ...restProps }: { children?: Snippet; [key: string]: unknown } = $props();
</script>

<DrawerPrimitive.Portal {...restProps}>
	{@render children?.()}
</DrawerPrimitive.Portal>
