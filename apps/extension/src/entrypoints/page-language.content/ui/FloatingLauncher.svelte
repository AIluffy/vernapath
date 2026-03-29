<script lang="ts">
  import { onMount } from "svelte";
  import type {
    LanguageUiStatus,
    ResolvedLanguageEntry,
    SiteLanguageCapability,
  } from "~/lib/language/types";
  import { subscribeLanguageStatus } from "~/lib/messaging/content-handlers";
  import { requestLanguageSwitch, requestOpenExtensionApp } from "~/lib/messaging/rpc";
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
      await requestOpenExtensionApp("dashboard");
    } finally {
      isOpeningDashboard = false;
    }
  }
</script>

<section class="pointer-events-auto w-[304px] rounded-[24px] border border-stone-200/85 bg-white/95 p-4 shadow-float backdrop-blur">
  <div class="flex items-start justify-between gap-3">
    <div>
      <p class="eyebrow">Page launcher</p>
      <h2 class="mt-2 text-base font-semibold text-stone-900">Floating launcher</h2>
      <p class="mt-2 text-sm leading-6 text-stone-600">
        Lightweight controls only. Full settings and diagnostics now live in the app tab.
      </p>
    </div>
    <StatusBadge {status} />
  </div>

  <div class="info-grid mt-4">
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

  <div class="mt-4 space-y-3">
    <label class="block text-xs font-semibold uppercase tracking-[0.18em] text-stone-500" for="floating-language-select">
      Quick switch
    </label>
    <select
      id="floating-language-select"
      class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-3 py-3 text-sm text-stone-800 outline-none transition focus:border-stone-400"
      bind:value={selectedLanguage}
    >
      {#each availableEntries as entry (entry.code)}
        <option value={entry.code}>{entry.label}</option>
      {/each}
    </select>
  </div>

  <div class="mt-4 grid gap-3">
    <button
      class="primary-button w-full disabled:cursor-not-allowed disabled:bg-stone-400"
      type="button"
      onclick={handleApply}
      disabled={!selectedLanguage || isApplying}
    >
      {isApplying ? "Switching..." : "Apply Native-First Switch"}
    </button>

    <button
      class="secondary-button w-full"
      type="button"
      onclick={handleOpenDashboard}
      disabled={isOpeningDashboard}
    >
      {isOpeningDashboard ? "Opening..." : "Open Dashboard"}
    </button>
  </div>
</section>
