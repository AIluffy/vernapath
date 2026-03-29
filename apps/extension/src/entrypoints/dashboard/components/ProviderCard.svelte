<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";
  import type { ProviderSummary } from "~/lib/shared/runtime-summary";
  import StatusBadge from "./StatusBadge.svelte";

  interface Props {
    provider: ProviderSummary;
    availability: string;
    role: string;
    children?: Snippet;
  }

  const toneMap = {
    ready: "success",
    checking: "accent",
    "download-required": "accent",
    initializing: "accent",
    "warming-up": "accent",
    unsupported: "neutral",
    offline: "neutral",
    error: "accent",
    "not-installed": "neutral",
  } as const;

  let { provider, availability, role, children }: Props = $props();
</script>

<Card class="h-full border-border/70 bg-card/90 shadow-sm">
  <CardHeader class="gap-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="space-y-2">
        <CardTitle class="text-base">{provider.name}</CardTitle>
        <CardDescription class="text-sm leading-6">{provider.description}</CardDescription>
      </div>
      <StatusBadge
        label={provider.state.replace(/-/g, " ")}
        tone={toneMap[provider.state] ?? "neutral"}
      />
    </div>
  </CardHeader>

  <CardContent class="space-y-4">
    <div class="info-grid">
      <div class="info-row">
        <span>Availability</span>
        <strong>{availability}</strong>
      </div>
      <div class="info-row">
        <span>Role</span>
        <strong>{role}</strong>
      </div>
      <div class="info-row">
        <span>Current action</span>
        <strong>{provider.actionLabel}</strong>
      </div>
    </div>

    <p class="text-sm leading-6 text-muted-foreground">{provider.detail}</p>

    <div>
      {@render children?.()}
    </div>
  </CardContent>
</Card>
