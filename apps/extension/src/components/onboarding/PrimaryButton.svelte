<script lang="ts">
  import type { Snippet } from "svelte";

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

<button
  class={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-3 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#4338CA] focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-300 ${fullWidth ? "w-full" : ""}`}
  {type}
  {disabled}
  {onclick}
>
  {@render children?.()}
</button>
