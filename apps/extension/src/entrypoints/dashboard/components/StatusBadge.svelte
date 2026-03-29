<script lang="ts">
  interface Props {
    label: string;
    tone?: "neutral" | "accent" | "success";
  }

  const toneMap = {
    neutral: "border-stone-300/80 bg-white/85 text-stone-700",
    accent: "border-amber-300/80 bg-amber-50 text-amber-800",
    success: "border-emerald-300/80 bg-emerald-50 text-emerald-800",
  } as const;

  let { label, tone = "neutral" }: Props = $props();
</script>

<span
  class={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${toneMap[tone]}`}
>
  {label}
</span>
