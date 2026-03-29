<script lang="ts">
  import type { Snippet } from "svelte";
  import StatusBadge from "./StatusBadge.svelte";

  interface Props {
    eyebrow: string;
    title: string;
    copy: string;
    badgeLabel?: string;
    badgeTone?: "neutral" | "accent" | "success";
    children?: Snippet;
  }

  let {
    eyebrow,
    title,
    copy,
    badgeLabel,
    badgeTone = "neutral",
    children,
  }: Props = $props();
</script>

<article class="card-surface h-full border-stone-200/90 bg-white/88">
  <div class="flex items-start justify-between gap-3">
    <div>
      <p class="eyebrow">{eyebrow}</p>
      <h2 class="mt-3 text-xl font-semibold tracking-tight text-stone-900">{title}</h2>
    </div>

    {#if badgeLabel}
      <StatusBadge label={badgeLabel} tone={badgeTone} />
    {/if}
  </div>

  <p class="panel-copy max-w-2xl">{copy}</p>

  <div class="mt-5">
    {@render children?.()}
  </div>
</article>
