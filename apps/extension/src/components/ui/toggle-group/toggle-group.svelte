<script lang="ts" module>
	import { getContext, setContext } from "svelte";
	import type { ToggleVariants } from "~/components/ui/toggle/index.js";

	type ToggleGroupContext = {
		getVariant: () => ToggleVariants["variant"];
		getSize: () => ToggleVariants["size"];
	};

	export function setToggleGroupCtx(props: ToggleGroupContext) {
		setContext("toggleGroup", props);
	}

	export function getToggleGroupCtx() {
		return getContext<ToggleGroupContext>("toggleGroup");
	}
</script>

<script lang="ts">
	import { ToggleGroup as ToggleGroupPrimitive } from "bits-ui";
	import { cn } from "~/lib/utils.js";

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		size = "default",
		variant = "default",
		...restProps
	}: ToggleGroupPrimitive.RootProps & ToggleVariants = $props();

	setToggleGroupCtx({
		getVariant: () => variant,
		getSize: () => size,
	});
</script>

<!--
Discriminated Unions + Destructing (required for bindable) do not
get along, so we shut typescript up by casting `value` to `never`.
-->
<ToggleGroupPrimitive.Root
	bind:value={value as never}
	bind:ref
	class={cn("flex items-center justify-center gap-1", className)}
	{...restProps}
/>
