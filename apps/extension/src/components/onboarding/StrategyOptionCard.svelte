<script lang="ts">
  import type { TranslationStrategyOption } from "~/lib/shared/onboarding";
  import Badge from "./Badge.svelte";
  import IconGlyph from "./IconGlyph.svelte";

  interface Props {
    option: TranslationStrategyOption;
    selected: boolean;
    onSelect?: () => void;
  }

  let { option, selected, onSelect }: Props = $props();
</script>

<button
  class={`h-full rounded-[20px] border p-5 text-left transition duration-200 hover:-translate-y-1 ${selected ? "border-indigo-300 bg-indigo-50/80 shadow-[0_28px_60px_-44px_rgba(79,70,229,0.45)]" : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-[0_22px_50px_-40px_rgba(15,23,42,0.28)]"}`}
  type="button"
  onclick={onSelect}
>
  <div class="flex items-start justify-between gap-3">
    <div class={`flex h-11 w-11 items-center justify-center rounded-2xl ${selected ? "bg-white text-indigo-600" : "bg-slate-100 text-slate-600"}`}>
      <IconGlyph name={option.icon} className="h-5 w-5" />
    </div>
    {#if option.label}
      <Badge label={option.label} tone="accent" />
    {/if}
  </div>

  <h3 class="mt-4 text-lg font-semibold text-slate-900">{option.name}</h3>
  <p class="mt-2 text-sm leading-6 text-slate-600">{option.description}</p>

  <div class="mt-4 rounded-2xl border border-slate-200 bg-white/80 p-3">
    <div class="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
      Routing chain
    </div>
    <div class="mt-2 text-sm leading-6 text-slate-700">{option.chain}</div>
  </div>
</button>
