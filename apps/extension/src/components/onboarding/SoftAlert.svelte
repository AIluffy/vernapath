<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    Alert,
    AlertDescription,
    AlertTitle,
  } from "~/components/ui/alert/index.js";
  import Badge from "./Badge.svelte";

  interface Props {
    tone?: "accent" | "success" | "warning" | "error";
    title: string;
    copy: string;
    children?: Snippet;
  }

  let { tone = "accent", title, copy, children }: Props = $props();

  const toneClasses = {
    accent: "border-border bg-secondary/40",
    success: "border-primary/20 bg-primary/5",
    warning: "border-amber-200 bg-amber-50/80",
    error: "border-destructive/20 bg-destructive/5",
  } as const;
</script>

<Alert class={`rounded-2xl px-4 py-3 ${toneClasses[tone]}`}>
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div>
      <AlertTitle class="text-sm">{title}</AlertTitle>
      <AlertDescription class="mt-1 text-sm leading-5">{copy}</AlertDescription>
    </div>
    <Badge
      label={tone === "success" ? "Ready" : tone === "warning" ? "Check" : tone === "error" ? "Action needed" : "Recommended"}
      tone={tone === "accent" ? "accent" : tone}
    />
  </div>
  {#if children}
    <div class="mt-3">
      {@render children()}
    </div>
  {/if}
</Alert>
