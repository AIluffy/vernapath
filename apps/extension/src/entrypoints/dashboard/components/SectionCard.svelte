<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";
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

<Card class="h-full border-border/70 shadow-sm">
  <CardHeader class="gap-4">
    <div class="flex items-start justify-between gap-3">
      <div class="space-y-2">
        <p class="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
          {eyebrow}
        </p>
        <CardTitle class="text-xl tracking-tight">{title}</CardTitle>
      </div>

      {#if badgeLabel}
        <StatusBadge label={badgeLabel} tone={badgeTone} />
      {/if}
    </div>

    <CardDescription class="max-w-3xl text-sm leading-6">{copy}</CardDescription>
  </CardHeader>

  <CardContent>
    {@render children?.()}
  </CardContent>
</Card>
