<script lang="ts">
  import type {
    LanguageUiStatus,
    ResolvedLanguageEntry,
    SiteLanguageCapability,
  } from "~/lib/language/types";
  import { subscribeLanguageStatus } from "~/lib/messaging/content-handlers";
  import { requestLanguageSwitch } from "~/lib/messaging/rpc";
  import LanguageDropdown from "./LanguageDropdown.svelte";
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
  let currentCapability = $state<SiteLanguageCapability>(
    initialState.capability,
  );
  let currentEntries = $state<ResolvedLanguageEntry[]>(initialState.entries);
  let selectedLanguage = $state(initialState.selectedLanguage);
  let status = $state<LanguageUiStatus>(initialState.status);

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

  const availableEntries = $derived(
    currentEntries.filter((entry) => entry.available),
  );

  $effect(() => {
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
</script>

<section class="pointer-events-auto w-[280px] rounded-[24px] border border-stone-200/80 bg-white/95 p-4 shadow-float backdrop-blur">
  <div class="mb-4 flex items-start justify-between gap-3">
    <div class="space-y-1">
      <p class="eyebrow">Page language</p>
      <h2 class="text-base font-semibold text-stone-900">Language switcher</h2>
    </div>
    <StatusBadge {status} />
  </div>

  <p class="mb-4 text-sm leading-6 text-stone-600">
    Native switching is attempted first. If it fails or the site does not
    support the target locale, the extension falls back to mock translation.
  </p>

  <div class="space-y-3">
    <LanguageDropdown bind:value={selectedLanguage} options={availableEntries} />

    <div class="info-grid">
      <div class="info-row">
        <span>Detected</span>
        <strong>{currentCapability.pageLang ?? "unknown"}</strong>
      </div>
      <div class="info-row">
        <span>Switch mode</span>
        <strong>{currentCapability.switchMode ?? "unknown"}</strong>
      </div>
      <div class="info-row">
        <span>Choices</span>
        <strong>{availableEntries.length}</strong>
      </div>
    </div>
  </div>

  <div class="mt-3 flex items-center justify-between text-xs text-stone-500">
    <span>native = site switch</span>
    <span>translation = extension fallback</span>
  </div>

  <button
    class="primary-button mt-4 w-full disabled:cursor-not-allowed disabled:bg-stone-400"
    type="button"
    onclick={handleApply}
    disabled={!selectedLanguage || isApplying}
  >
    {isApplying ? "Switching..." : "Apply"}
  </button>
</section>
