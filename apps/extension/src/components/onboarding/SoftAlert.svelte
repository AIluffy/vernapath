<script lang="ts">
  import type { Snippet } from "svelte";
  import Badge from "./Badge.svelte";

  interface Props {
    tone?: "accent" | "success" | "warning" | "error";
    title: string;
    copy: string;
    children?: Snippet;
  }

  let { tone = "accent", title, copy, children }: Props = $props();

  const toneClasses = {
    accent: "border-indigo-200 bg-indigo-50/80",
    success: "border-emerald-200 bg-emerald-50/80",
    warning: "border-amber-200 bg-amber-50/80",
    error: "border-rose-200 bg-rose-50/80",
  } as const;
</script>

<section class={`rounded-2xl border p-4 ${toneClasses[tone]}`}>
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div>
      <div class="text-sm font-semibold text-slate-900">{title}</div>
      <p class="mt-1 text-sm leading-6 text-slate-600">{copy}</p>
    </div>
    <Badge
      label={tone === "success" ? "Ready" : tone === "warning" ? "Check" : tone === "error" ? "Action needed" : "Recommended"}
      tone={tone === "accent" ? "accent" : tone}
    />
  </div>
  {#if children}
    <div class="mt-4">
      {@render children()}
    </div>
  {/if}
</section>
