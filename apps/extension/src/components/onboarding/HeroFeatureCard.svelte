<script lang="ts">
  import IconGlyph from "./IconGlyph.svelte";

  interface Props {
    pills: string[];
    flowItems: string[];
  }

  let { pills, flowItems }: Props = $props();
</script>

<section class="relative overflow-hidden rounded-[24px] border border-slate-200 bg-[radial-gradient(circle_at_top_left,rgba(139,92,246,0.12),transparent_34%),radial-gradient(circle_at_bottom_right,rgba(6,182,212,0.12),transparent_34%),linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-6 shadow-[0_24px_60px_-44px_rgba(15,23,42,0.28)]">
  <div class="pointer-events-none absolute -left-10 top-10 h-28 w-28 rounded-full bg-violet-300/20 blur-3xl"></div>
  <div class="pointer-events-none absolute -right-8 bottom-4 h-24 w-24 rounded-full bg-cyan-300/20 blur-3xl"></div>

  <div class="relative">
    <div class="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-600">
      <IconGlyph name="routing" className="h-4 w-4" />
      Product route
    </div>

    <div class="mt-5 grid gap-3">
      {#each flowItems as item, index (item)}
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/80 bg-white/80 text-sm font-semibold text-slate-700 shadow-sm">
            {index + 1}
          </div>
          <div class="flex-1 rounded-2xl border border-white/80 bg-white/80 px-4 py-3 text-sm font-medium text-slate-700 shadow-sm">
            {item}
          </div>
        </div>
      {/each}
    </div>

    <div class="mt-6 flex flex-wrap gap-2">
      {#each pills as pill (pill)}
        <span class="inline-flex items-center rounded-full border border-white/80 bg-white/85 px-3 py-1.5 text-sm text-slate-600 shadow-sm">
          {pill}
        </span>
      {/each}
    </div>
  </div>
</section>
