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
  class={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-200 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 ${fullWidth ? "w-full" : ""}`}
  {type}
  {disabled}
  {onclick}
>
  {@render children?.()}
</button>
