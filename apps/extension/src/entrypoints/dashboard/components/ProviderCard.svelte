<script lang="ts">
  import type { Snippet } from "svelte";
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

<article class="mini-card">
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h3 class="text-base font-semibold text-stone-900">{provider.name}</h3>
      <p class="mt-2 text-sm leading-6 text-stone-600">{provider.description}</p>
    </div>
    <StatusBadge
      label={provider.state.replace(/-/g, " ")}
      tone={toneMap[provider.state] ?? "neutral"}
    />
  </div>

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

  <p class="mt-4 text-sm leading-6 text-stone-600">{provider.detail}</p>

  <div class="mt-4">
    {@render children?.()}
  </div>
</article>
