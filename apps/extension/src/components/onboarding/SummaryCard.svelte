<script lang="ts">
  interface SummaryItem {
    label: string;
    value: string;
  }

  interface Props {
    title: string;
    copy: string;
    items: SummaryItem[];
  }

  let { title, copy, items }: Props = $props();
</script>

<section class="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_24px_60px_-48px_rgba(15,23,42,0.28)]">
  <h3 class="text-[18px] font-semibold leading-7 text-slate-900">{title}</h3>
  <p class="mt-2 text-sm leading-6 text-slate-600">{copy}</p>

  <div class="mt-5 space-y-3">
    {#each items as item (item.label)}
      <div class="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
        <span class="text-sm text-slate-500">{item.label}</span>
        <strong class="text-sm font-semibold text-slate-900">{item.value}</strong>
      </div>
    {/each}
  </div>
</section>
