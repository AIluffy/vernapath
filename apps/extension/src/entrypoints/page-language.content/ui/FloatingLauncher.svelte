<script lang="ts">
  import { onMount } from "svelte";
  import { Button } from "~/components/ui/button/index.js";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";
  import { NativeSelect } from "~/components/ui/native-select/index.js";
  import type {
    LanguageUiStatus,
    ResolvedLanguageEntry,
    SiteLanguageCapability,
  } from "~/lib/language/types";
  import { subscribeLanguageStatus } from "~/lib/messaging/content-handlers";
  import { requestLanguageSwitch, requestOpenDashboard } from "~/lib/messaging/rpc";
  import StatusBadge from "./StatusBadge.svelte";

  interface Props {
    capability: SiteLanguageCapability;
    entries?: ResolvedLanguageEntry[];
  }

  let { capability, entries = [] }: Props = $props();

  function createEmptyCapability(): SiteLanguageCapability {
    return {
      supportedLanguages: [],
      confidence: 0,
      switchMode: "unknown",
    };
  }

  function getInitialSelection(options: ResolvedLanguageEntry[]): string {
    return (
      options.find((entry) => !entry.active && entry.available)?.code ??
      options.find((entry) => entry.available)?.code ??
      ""
    );
  }

  function getInitialStatus(options: ResolvedLanguageEntry[]): LanguageUiStatus {
    return options.some((entry) => entry.available) ? "idle" : "failed";
  }

  const initialState = (() => {
    const nextEntries = [...entries];

    return {
      capability: capability ?? createEmptyCapability(),
      entries: nextEntries,
      selectedLanguage: getInitialSelection(nextEntries),
      status: getInitialStatus(nextEntries),
    };
  })();

  let isApplying = $state(false);
  let isOpeningDashboard = $state(false);
  let currentCapability = $state<SiteLanguageCapability>(initialState.capability);
  let currentEntries = $state<ResolvedLanguageEntry[]>(initialState.entries);
  let selectedLanguage = $state(initialState.selectedLanguage);
  let status = $state<LanguageUiStatus>(initialState.status);

  const availableEntries = $derived(currentEntries.filter((entry) => entry.available));
  const activeLanguage = $derived(
    currentEntries.find((entry) => entry.active)?.label ??
      currentCapability.pageLang ??
      "unknown",
  );

  function applyLanguageState(
    nextCapability: SiteLanguageCapability,
    nextEntries: ResolvedLanguageEntry[],
    nextStatus: LanguageUiStatus = getInitialStatus(nextEntries),
  ) {
    currentCapability = nextCapability;
    currentEntries = nextEntries;
    selectedLanguage = getInitialSelection(nextEntries);
    status = nextStatus;
  }

  onMount(() => {
    const unsubscribe = subscribeLanguageStatus((payload) => {
      status = payload.status;
      if (payload.status !== "switching") {
        isApplying = false;
      }
    });

    return unsubscribe;
  });

  async function handleApply() {
    if (!selectedLanguage || isApplying) {
      return;
    }

    isApplying = true;
    const result = await requestLanguageSwitch(selectedLanguage);
    applyLanguageState(result.capability, result.entries, result.status);
    isApplying = false;
  }

  async function handleOpenDashboard() {
    if (isOpeningDashboard) {
      return;
    }

    isOpeningDashboard = true;
    try {
      await requestOpenDashboard("dashboard");
    } finally {
      isOpeningDashboard = false;
    }
  }
</script>

<Card class="pointer-events-auto w-[304px] border-border/80 bg-background/95 shadow-lg backdrop-blur">
  <CardHeader class="gap-3">
    <div class="flex items-start justify-between gap-3">
      <div>
        <p class="eyebrow">Page launcher</p>
        <CardTitle class="mt-2 text-base">Floating launcher</CardTitle>
        <CardDescription class="mt-2 text-sm leading-6">
        Lightweight controls only. Full settings and diagnostics now live in the dashboard tab.
        </CardDescription>
      </div>
      <StatusBadge {status} />
    </div>
  </CardHeader>

  <CardContent class="space-y-4">
    <div class="info-grid">
      <div class="info-row">
        <span>Current</span>
        <strong>{activeLanguage}</strong>
      </div>
      <div class="info-row">
        <span>Mode</span>
        <strong>{currentCapability.switchMode ?? "unknown"}</strong>
      </div>
      <div class="info-row">
        <span>Choices</span>
        <strong>{availableEntries.length}</strong>
      </div>
    </div>

    <div class="space-y-3">
      <label class="block text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground" for="floating-language-select">
        Quick switch
      </label>
      <NativeSelect id="floating-language-select" bind:value={selectedLanguage}>
        {#each availableEntries as entry (entry.code)}
          <option value={entry.code}>{entry.label}</option>
        {/each}
      </NativeSelect>
    </div>

    <div class="grid gap-3">
      <Button
        class="w-full"
        type="button"
        onclick={handleApply}
        disabled={!selectedLanguage || isApplying}
      >
        {isApplying ? "Switching..." : "Apply Native-First Switch"}
      </Button>

      <Button
        variant="outline"
        class="w-full"
        type="button"
        onclick={handleOpenDashboard}
        disabled={isOpeningDashboard}
      >
        {isOpeningDashboard ? "Opening..." : "Open Dashboard"}
      </Button>
    </div>
  </CardContent>
</Card>
