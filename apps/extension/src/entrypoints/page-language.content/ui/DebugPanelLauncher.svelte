<script lang="ts">
  import { onMount } from "svelte";
  import ActivityIcon from "@lucide/svelte/icons/activity";
  import BugIcon from "@lucide/svelte/icons/bug";
  import DatabaseIcon from "@lucide/svelte/icons/database";
  import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import LanguagesIcon from "@lucide/svelte/icons/languages";
  import RefreshCwIcon from "@lucide/svelte/icons/refresh-cw";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import { Badge } from "~/components/ui/badge/index.js";
  import { Button } from "~/components/ui/button/index.js";
  import { Checkbox } from "~/components/ui/checkbox/index.js";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";
  import { ScrollArea } from "~/components/ui/scroll-area/index.js";
  import * as Sheet from "~/components/ui/sheet/index.js";
  import * as Tabs from "~/components/ui/tabs/index.js";
  import type { NativeSwitchAttemptResult, SiteLanguageCapability } from "~/lib/domains/language/types";
  import type { LanguageUiStatus, ResolvedLanguageEntry } from "~/lib/domains/language/types";
  import { subscribeLanguageStatus } from "~/lib/platform/messaging/content-handlers";
  import type { PageDebugPanelSnapshot } from "~/lib/platform/messaging/protocol";
  import {
    requestClearPageDebugCaches,
    requestDebugPanelSnapshot,
    requestLanguageSwitch,
    requestOpenDashboard,
    requestTranslationFallback,
  } from "~/lib/platform/messaging/rpc";
  import {
    DEBUG_ACTION_DEFINITIONS,
    DEBUG_ACTION_PROVIDER_GROUPS,
    getDebugTranslationProviderIds,
    normalizeDebugActionIds,
    type DebugActionId,
  } from "~/lib/support/debug/actions";
  import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
  import { setDebugEnabledActions } from "~/lib/platform/storage/settings";
  import type { TranslationResult } from "~/lib/domains/translation/types";
  import PanelLanguageSelector from "./PanelLanguageSelector.svelte";
  import StatusBadge from "./StatusBadge.svelte";

  type DebugTab = "switch" | "diagnostics" | "logs";
  type ActionLoading = "" | "refresh" | "switch" | "fallback" | "clear" | "dashboard" | "settings";
  type ActionKind =
    | "refresh"
    | "native-switch"
    | "fallback"
    | "clear-caches"
    | "settings"
    | "error";

  interface LastActionResult {
    kind: ActionKind;
    createdAt: string;
    status: LanguageUiStatus;
    detail: string;
    targetLanguage?: string;
    nativeResult?: NativeSwitchAttemptResult;
    translationResult?: TranslationResult;
  }

  function createEmptyCapability(): SiteLanguageCapability {
    return {
      supportedLanguages: [],
      confidence: 0,
      switchMode: "unknown",
    };
  }

  function createEmptySnapshot(): PageDebugPanelSnapshot {
    return {
      settings: {
        debug: true,
        showFloatingSwitcher: true,
        diagnosticsEnabled: true,
        nativeFirst: true,
        fallbackTranslation: {
          selectedProviderId: "ollama",
        },
        currentMode: "enhanced",
        debugEnabledActions: [],
      },
      page: {
        url: window.location.href,
        title: document.title,
      },
      capability: createEmptyCapability(),
      entries: [],
      session: null,
      providers: [],
      cacheSummary: {
        capability: {
          hits: 0,
          misses: 0,
          entries: 0,
        },
        recipe: {
          hits: 0,
          misses: 0,
          entries: 0,
        },
        translation: {
          hits: 0,
          misses: 0,
          entries: 0,
        },
      },
      recentLogs: [],
      lastProviderSelection: undefined,
      routeExplanation: undefined,
      runtime: {
        configuredStrategy: "Native First · enhanced",
        activeStrategy: "Detection analysis",
        currentStage: "Awaiting detection",
        stageDetail: "Open refresh analysis to resolve the current site's language capability and route.",
      },
    };
  }

  function getInitialStatus(entries: ResolvedLanguageEntry[]): LanguageUiStatus {
    return entries.some((entry) => entry.available) ? "idle" : "failed";
  }

  function getPreferredLanguage(entries: ResolvedLanguageEntry[], current = ""): string {
    const availableEntries = entries.filter((entry) => entry.available);

    if (current && availableEntries.some((entry) => entry.code === current)) {
      return current;
    }

    return (
      availableEntries.find((entry) => !entry.active)?.code ??
      availableEntries[0]?.code ??
      ""
    );
  }

  function formatProviderName(providerId?: string): string {
    if (!providerId) {
      return "Not selected";
    }

    return providerId.replace(/-/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
  }

  function formatRuntimeLabel(value?: string): string {
    if (!value) {
      return "Unknown";
    }

    return value
      .replace(/\+/g, " + ")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (character) => character.toUpperCase());
  }

  function formatStatusLabel(statusValue: LanguageUiStatus): string {
    return statusValue.charAt(0).toUpperCase() + statusValue.slice(1);
  }

  function formatTime(value?: string): string {
    if (!value) {
      return "Not recorded";
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  function formatPayload(payload?: Record<string, unknown>): string {
    if (!payload) {
      return "";
    }

    try {
      return JSON.stringify(payload, null, 2);
    } catch {
      return "";
    }
  }

  function getPageHost(url?: string): string {
    try {
      return url ? new URL(url).host.replace(/^www\./, "") : "No active page";
    } catch {
      return "No active page";
    }
  }

  function createActionResult(
    kind: ActionKind,
    statusValue: LanguageUiStatus,
    detail: string,
    extra: Partial<LastActionResult> = {},
  ): LastActionResult {
    return {
      kind,
      createdAt: new Date().toISOString(),
      status: statusValue,
      detail,
      ...extra,
    };
  }

  function getNativeSwitchDetail(result: Awaited<ReturnType<typeof requestLanguageSwitch>>): string {
    if (!result.nativeResult) {
      return "Native-first switch completed without verification details.";
    }

    const verification = result.nativeResult.verification;
    const switchMode = result.nativeResult.switchMode ?? "unknown";
    const finalLanguage = verification.finalLanguage ?? "unknown";

    return `Native ${switchMode} path returned ${result.nativeResult.status}. Final language: ${finalLanguage}. Confidence ${(verification.confidence * 100).toFixed(0)}%.`;
  }

  function getFallbackDetail(
    result: Awaited<ReturnType<typeof requestTranslationFallback>>,
  ): string {
    if (!result.translationResult) {
      return "Fallback translation returned no provider diagnostics.";
    }

    const translationResult = result.translationResult;
    const cacheSummary = `${translationResult.cacheHits ?? 0} cache hits / ${translationResult.cacheMisses ?? 0} misses`;
    const executionHostSummary = translationResult.executionHost ?? "background";

    return `${formatProviderName(translationResult.provider)} translated ${translationResult.translatedNodes} nodes using ${executionHostSummary}. ${cacheSummary}.`;
  }

  let panelOpen = $state(false);
  let panelTab = $state<DebugTab>("switch");
  let snapshot = $state<PageDebugPanelSnapshot>(createEmptySnapshot());
  let selectedLanguage = $state("");
  let status = $state<LanguageUiStatus>("idle");
  let snapshotLoading = $state(true);
  let actionLoading = $state<ActionLoading>("");
  let lastActionResult = $state<LastActionResult | null>(null);

  const availableEntries = $derived(snapshot.entries.filter((entry) => entry.available));
  const activeEntry = $derived(snapshot.entries.find((entry) => entry.active));
  const activeLanguageLabel = $derived(
    activeEntry?.label ?? snapshot.capability.pageLang ?? "Unknown",
  );
  const activeProviderLabel = $derived(
    formatProviderName(snapshot.session?.activeProvider ?? snapshot.lastProviderSelection?.providerId),
  );
  const pageHost = $derived(getPageHost(snapshot.page.url));
  const confidenceLabel = $derived(`${Math.round(snapshot.capability.confidence * 100)}%`);
  const detectorHits = $derived(snapshot.capability.detectorHits ?? []);
  const detectionEvidence = $derived(snapshot.capability.evidence ?? []);
  const localeMapEntries = $derived(Object.entries(snapshot.capability.localeMap ?? {}));
  const panelBusy = $derived(snapshotLoading || actionLoading !== "");
  const enabledDebugActions = $derived(normalizeDebugActionIds(snapshot.settings.debugEnabledActions));
  const enabledTranslationProviders = $derived(getDebugTranslationProviderIds(enabledDebugActions));
  const canRunNativeSwitch = $derived(enabledDebugActions.includes("native.switch"));
  const canRunFallbackTranslation = $derived(enabledTranslationProviders.length > 0);
  const debugWhitelistEmpty = $derived(enabledDebugActions.length === 0);
  const detectionSourceLabel = $derived(
    formatRuntimeLabel(snapshot.capability.capabilitySource ?? "unknown"),
  );
  const strategyLabel = $derived(snapshot.runtime.configuredStrategy);
  const stageLabel = $derived(snapshot.runtime.currentStage);
  const latestRouteTrace = $derived(snapshot.latestRouteTrace ?? snapshot.session?.latestRouteTrace);
  const routeExplanation = $derived(
    snapshot.routeExplanation ??
      snapshot.runtime.latestRoute ?? {
        latestRoute:
          snapshot.session?.providerSelectionReason ??
          snapshot.lastProviderSelection?.reason ??
          "No provider decision has been recorded for this page yet.",
        mainExplanation:
          snapshot.session?.providerSelectionReason ??
          snapshot.lastProviderSelection?.reason ??
          "No provider decision has been recorded for this page yet.",
        attempts: [],
      },
  );
  const latestRouteDecision = $derived(routeExplanation.mainExplanation);
  const routeAttempts = $derived(routeExplanation.attempts);

  function syncSnapshot(nextSnapshot: PageDebugPanelSnapshot): void {
    snapshot = nextSnapshot;
    selectedLanguage = getPreferredLanguage(nextSnapshot.entries, selectedLanguage);
    status = nextSnapshot.session?.uiStatus ?? getInitialStatus(nextSnapshot.entries);
  }

  async function loadSnapshot(options: { forceFresh?: boolean; announce?: boolean } = {}) {
    snapshotLoading = true;

    try {
      const nextSnapshot = await requestDebugPanelSnapshot({
        forceFresh: options.forceFresh,
      });
      syncSnapshot(nextSnapshot);

      if (options.announce) {
        lastActionResult = createActionResult(
          "refresh",
          status,
          "Page capability analysis refreshed for the current tab.",
        );
      }
    } catch (error: unknown) {
      status = "failed";
      lastActionResult = createActionResult(
        "error",
        "failed",
        error instanceof Error ? error.message : "Unable to refresh the debug snapshot.",
      );
    } finally {
      snapshotLoading = false;
    }
  }

  async function handleRefresh(): Promise<void> {
    if (snapshotLoading) {
      return;
    }

    await loadSnapshot({
      forceFresh: true,
      announce: true,
    });
  }

  async function handleNativeSwitch(): Promise<void> {
    if (!selectedLanguage || actionLoading) {
      return;
    }

    actionLoading = "switch";
    try {
      const result = await requestLanguageSwitch(selectedLanguage, {
        debugAllowedActions: enabledDebugActions,
      });
      status = result.status;
      lastActionResult = createActionResult("native-switch", result.status, getNativeSwitchDetail(result), {
        targetLanguage: result.targetLanguage,
        nativeResult: result.nativeResult,
      });
      await loadSnapshot();
    } catch (error: unknown) {
      status = "failed";
      lastActionResult = createActionResult(
        "error",
        "failed",
        error instanceof Error ? error.message : "Native-first switch failed.",
      );
      await loadSnapshot();
    } finally {
      actionLoading = "";
    }
  }

  async function handleForceFallback(): Promise<void> {
    if (!selectedLanguage || actionLoading) {
      return;
    }

    actionLoading = "fallback";
    try {
      const result = await requestTranslationFallback({
        targetLanguage: selectedLanguage,
        sourceLanguage: snapshot.capability.pageLang,
        debugAllowedActions: enabledDebugActions,
      });
      status = result.status;
      lastActionResult = createActionResult("fallback", result.status, getFallbackDetail(result), {
        targetLanguage: result.targetLanguage,
        translationResult: result.translationResult,
      });
      await loadSnapshot();
    } catch (error: unknown) {
      status = "failed";
      lastActionResult = createActionResult(
        "error",
        "failed",
        error instanceof Error ? error.message : "Forced fallback translation failed.",
      );
      await loadSnapshot();
    } finally {
      actionLoading = "";
    }
  }

  function getGroupSelectionState(actionIds: DebugActionId[]): {
    checked: boolean;
    indeterminate: boolean;
  } {
    const enabledCount = actionIds.filter((actionId) => enabledDebugActions.includes(actionId)).length;
    return {
      checked: enabledCount === actionIds.length,
      indeterminate: enabledCount > 0 && enabledCount < actionIds.length,
    };
  }

  async function applyDebugWhitelist(nextActions: DebugActionId[]): Promise<void> {
    actionLoading = "settings";

    try {
      await setDebugEnabledActions(nextActions);
      await loadSnapshot();
      lastActionResult = createActionResult(
        "settings",
        "idle",
        nextActions.length > 0
          ? `Debug whitelist updated with ${nextActions.length} enabled action${nextActions.length === 1 ? "" : "s"}.`
          : "Debug whitelist cleared. Enable at least one action before running tests.",
      );
    } catch (error: unknown) {
      status = "failed";
      lastActionResult = createActionResult(
        "error",
        "failed",
        error instanceof Error ? error.message : "Unable to update the debug whitelist.",
      );
    } finally {
      actionLoading = "";
    }
  }

  async function toggleDebugAction(actionId: DebugActionId): Promise<void> {
    const nextActions = enabledDebugActions.includes(actionId)
      ? enabledDebugActions.filter((candidate) => candidate !== actionId)
      : [...enabledDebugActions, actionId];

    await applyDebugWhitelist(normalizeDebugActionIds(nextActions));
  }

  async function toggleProviderGroup(actionIds: DebugActionId[]): Promise<void> {
    const { checked } = getGroupSelectionState(actionIds);
    const retained = enabledDebugActions.filter((actionId) => !actionIds.includes(actionId));
    const nextActions = checked ? retained : [...retained, ...actionIds];

    await applyDebugWhitelist(normalizeDebugActionIds(nextActions));
  }

  async function handleClearCaches(): Promise<void> {
    if (actionLoading) {
      return;
    }

    actionLoading = "clear";
    try {
      const nextSnapshot = await requestClearPageDebugCaches();
      syncSnapshot(nextSnapshot);
      lastActionResult = createActionResult(
        "clear-caches",
        "idle",
        "Capability, recipe, translation caches, and the current tab session snapshot were cleared.",
      );
    } catch (error: unknown) {
      status = "failed";
      lastActionResult = createActionResult(
        "error",
        "failed",
        error instanceof Error ? error.message : "Unable to clear page-level caches.",
      );
    } finally {
      actionLoading = "";
    }
  }

  async function handleOpenDashboard(): Promise<void> {
    if (actionLoading) {
      return;
    }

    actionLoading = "dashboard";
    try {
      await requestOpenDashboard("dashboard");
    } finally {
      actionLoading = "";
    }
  }

  onMount(() => {
    void loadSnapshot();

    const unsubscribeStatus = subscribeLanguageStatus((payload) => {
      status = payload.status;
    });

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName === "local" && STORAGE_KEYS.settings in changes) {
        void loadSnapshot();
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      unsubscribeStatus();
      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  });
</script>

<Sheet.Root bind:open={panelOpen}>
  <div class="pointer-events-auto flex justify-end">
    <Button
      type="button"
      variant="outline"
      class="debug-console-trigger group flex min-w-[238px] items-center justify-between gap-3 rounded-3xl border border-border/70 bg-background/92 px-3 py-2 shadow-[0_18px_48px_-24px_rgba(15,23,42,0.45)] backdrop-blur-xl"
      onclick={() => {
        panelOpen = true;
      }}
    >
      <div class="flex min-w-0 items-center gap-3">
        <div class="debug-console-mark">
          <BugIcon class="size-4" />
        </div>
        <div class="min-w-0 text-left">
          <p class="debug-console-eyebrow">Translation Debug Console</p>
          <p class="truncate text-sm font-semibold text-foreground">{pageHost}</p>
        </div>
      </div>
      <StatusBadge {status} />
    </Button>
  </div>

  <Sheet.Content
    side="right"
    class="page-debug-sheet border-border/70 bg-background/96 p-0 text-foreground shadow-2xl backdrop-blur-2xl sm:max-w-[420px]"
  >
    <div class="flex h-full flex-col">
      <div class="border-b border-border/70 bg-linear-to-br from-background via-background to-secondary/35 px-4 py-4 pr-14">
        <div class="flex items-start justify-between gap-3">
          <div class="space-y-2">
            <p class="debug-console-eyebrow">Operator Console</p>
            <div>
              <h2 class="text-lg font-semibold tracking-tight text-foreground">
                Page translation test bench
              </h2>
              <p class="mt-1 text-sm leading-6 text-muted-foreground">
                Run native-first switching, force fallback translation, and inspect the runtime path without leaving the page.
              </p>
            </div>
          </div>
          <Badge variant="outline" class="rounded-full border-border/80 bg-background/80 px-2.5 py-1">
            {snapshot.settings.diagnosticsEnabled ? "Diagnostics on" : "Diagnostics off"}
          </Badge>
        </div>

        <div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div class="debug-summary-tile">
            <span class="debug-summary-label">Current</span>
            <strong>{activeLanguageLabel}</strong>
          </div>
          <div class="debug-summary-tile">
            <span class="debug-summary-label">Detection</span>
            <strong>{detectionSourceLabel}</strong>
          </div>
          <div class="debug-summary-tile">
            <span class="debug-summary-label">Strategy</span>
            <strong>{strategyLabel}</strong>
          </div>
          <div class="debug-summary-tile">
            <span class="debug-summary-label">Stage</span>
            <strong>{stageLabel}</strong>
          </div>
          <div class="debug-summary-tile sm:col-span-4">
            <span class="debug-summary-label">Provider</span>
            <strong>{activeProviderLabel}</strong>
            <p class="text-xs leading-5 text-muted-foreground">{snapshot.runtime.stageDetail}</p>
          </div>
        </div>
      </div>

      <ScrollArea class="flex-1">
        <div class="space-y-4 p-4">
          {#if !snapshot.settings.diagnosticsEnabled}
            <div class="rounded-2xl border border-border/70 bg-accent/55 px-4 py-3 text-sm text-muted-foreground">
              Persistent diagnostics are disabled in settings. This panel still works, but logs and recovery clues may be incomplete.
            </div>
          {/if}

          <Card class="border-border/80 bg-background/85 shadow-sm">
            <CardContent class="flex items-center justify-between gap-3 p-4">
              <div class="min-w-0">
                <p class="debug-console-eyebrow">Active page</p>
                <p class="mt-1 truncate text-sm font-medium text-foreground">
                  {snapshot.page.title || "Untitled page"}
                </p>
                <p class="mt-1 truncate text-xs text-muted-foreground">
                  {snapshot.page.url || "No page URL available"}
                </p>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  class="rounded-full"
                  onclick={handleRefresh}
                  disabled={panelBusy}
                >
                  <RefreshCwIcon class={`size-4 ${snapshotLoading ? "animate-spin" : ""}`} />
                  {snapshotLoading ? "Refreshing" : "Refresh"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  class="rounded-full"
                  onclick={handleOpenDashboard}
                  disabled={actionLoading === "dashboard"}
                >
                  <ExternalLinkIcon class="size-4" />
                  {actionLoading === "dashboard" ? "Opening" : "Dashboard"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Tabs.Root bind:value={panelTab} class="gap-4">
            <Tabs.List variant="line" class="w-full rounded-2xl border border-border/70 bg-background/70 p-1">
              <Tabs.Trigger value="switch">
                <LanguagesIcon class="size-4" />
                Switch
              </Tabs.Trigger>
              <Tabs.Trigger value="diagnostics">
                <DatabaseIcon class="size-4" />
                Diagnostics
              </Tabs.Trigger>
              <Tabs.Trigger value="logs">
                <FileTextIcon class="size-4" />
                Logs
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value="switch" class="space-y-4">
              <Card class="border-border/80 bg-background/85 shadow-sm">
                <CardHeader>
                  <CardTitle class="text-base">Detection and strategy</CardTitle>
                  <CardDescription>
                    Current website detection result and the runtime stage for the active strategy.
                  </CardDescription>
                </CardHeader>
                <CardContent class="space-y-4">
                  <div class="grid grid-cols-2 gap-2">
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Site detection</span>
                      <strong>{detectionSourceLabel}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Confidence</span>
                      <strong>{confidenceLabel}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Strategy</span>
                      <strong>{strategyLabel}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Current stage</span>
                      <strong>{stageLabel}</strong>
                    </div>
                  </div>

                  <div class="rounded-2xl border border-border/70 bg-accent/30 p-4">
                    <p class="debug-console-eyebrow">Current website detection</p>
                    <div class="mt-3 grid gap-2 text-sm">
                      <p>
                        <span class="font-medium text-foreground">Detected language:</span>
                        <span class="ml-2 text-muted-foreground">
                          {snapshot.capability.pageLang ?? activeLanguageLabel}
                        </span>
                      </p>
                      <p>
                        <span class="font-medium text-foreground">Switch mode:</span>
                        <span class="ml-2 text-muted-foreground">
                          {formatRuntimeLabel(snapshot.capability.switchMode ?? "unknown")}
                        </span>
                      </p>
                      <p>
                        <span class="font-medium text-foreground">Strategy stage:</span>
                        <span class="ml-2 text-muted-foreground">{snapshot.runtime.stageDetail}</span>
                      </p>
                    </div>
                  </div>

                  <div class="grid gap-3 sm:grid-cols-2">
                    <div class="rounded-2xl border border-border/70 bg-accent/25 p-4">
                      <p class="debug-console-eyebrow">Detector hits</p>
                      <div class="mt-3 flex flex-wrap gap-2">
                        {#if detectorHits.length === 0}
                          <Badge variant="outline">No detectors recorded</Badge>
                        {:else}
                          {#each detectorHits as hit (hit)}
                            <Badge variant="outline" class="rounded-full px-2.5 py-1">
                              {formatRuntimeLabel(hit)}
                            </Badge>
                          {/each}
                        {/if}
                      </div>
                    </div>

                    <div class="rounded-2xl border border-border/70 bg-accent/25 p-4">
                      <p class="debug-console-eyebrow">Detection evidence</p>
                      <div class="mt-3 flex flex-wrap gap-2">
                        {#if detectionEvidence.length === 0}
                          <Badge variant="outline">No evidence captured</Badge>
                        {:else}
                          {#each detectionEvidence as item (`evidence:${item}`)}
                            <Badge variant="outline" class="rounded-full px-2.5 py-1">
                              {item}
                            </Badge>
                          {/each}
                        {/if}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card class="border-border/80 bg-background/85 shadow-sm">
                <CardHeader class="gap-3">
                  <div class="flex items-center justify-between gap-3">
                    <div>
                      <CardTitle class="text-base">Translation actions</CardTitle>
                      <CardDescription class="mt-1">
                        Choose a target language, then exercise the native path or the forced fallback path directly.
                      </CardDescription>
                    </div>
                    <StatusBadge {status} />
                  </div>
                </CardHeader>
                <CardContent class="space-y-4">
                  <div class="grid grid-cols-3 gap-2">
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Choices</span>
                      <strong>{availableEntries.length}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Confidence</span>
                      <strong>{confidenceLabel}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Mode</span>
                      <strong>{detectionSourceLabel}</strong>
                    </div>
                  </div>

                  <div class="space-y-3">
                    <label
                      class="block text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground"
                      for="debug-language-select"
                    >
                      Target language
                    </label>
                    <PanelLanguageSelector
                      id="debug-language-select"
                      bind:value={selectedLanguage}
                      options={availableEntries.map((entry) => ({
                        code: entry.code,
                        label: entry.label,
                      }))}
                      placeholder="Choose a language"
                      disabled={panelBusy}
                    />
                  </div>

                  <div class="space-y-3 rounded-2xl border border-border/70 bg-accent/20 p-4">
                    <div class="flex items-start justify-between gap-3">
                      <div>
                        <p class="debug-console-eyebrow">Debug feature whitelist</p>
                        <p class="mt-1 text-sm leading-6 text-muted-foreground">
                          Only the checked actions are allowed for Debug panel analysis and test
                          runs.
                        </p>
                      </div>
                      <Badge variant="outline" class="rounded-full px-2.5 py-1">
                        {enabledDebugActions.length} enabled
                      </Badge>
                    </div>

                    {#if debugWhitelistEmpty}
                      <div class="rounded-2xl border border-amber-300/60 bg-amber-100/70 px-4 py-3 text-sm text-amber-900">
                        Enable at least one debug action before running native switch or fallback
                        translation tests. Refresh analysis will continue with heuristic-only
                        detection.
                      </div>
                    {/if}

                    <div class="space-y-3">
                      {#each DEBUG_ACTION_PROVIDER_GROUPS as group (group.id)}
                        {@const groupState = getGroupSelectionState(group.actionIds)}
                        <div class="rounded-2xl border border-border/70 bg-background/75 p-3">
                          <div class="flex items-start gap-3">
                            <Checkbox
                              checked={groupState.checked}
                              indeterminate={groupState.indeterminate}
                              onclick={() => void toggleProviderGroup(group.actionIds)}
                              aria-label={`Toggle ${group.label} debug actions`}
                            />
                            <div class="min-w-0 flex-1">
                              <div class="flex items-start justify-between gap-3">
                                <div>
                                  <p class="text-sm font-semibold text-foreground">{group.label}</p>
                                  <p class="mt-1 text-xs leading-5 text-muted-foreground">
                                    {group.description}
                                  </p>
                                </div>
                                <Badge variant="outline" class="rounded-full px-2 py-0.5 text-[11px]">
                                  {group.actionIds.filter((actionId) => enabledDebugActions.includes(actionId)).length}/{group.actionIds.length}
                                </Badge>
                              </div>

                              <div class="mt-3 space-y-2">
                                {#each group.actionIds as actionId (actionId)}
                                  <div class="flex items-start gap-3 rounded-xl border border-border/60 bg-accent/15 px-3 py-2">
                                    <Checkbox
                                      checked={enabledDebugActions.includes(actionId)}
                                      onclick={() => void toggleDebugAction(actionId)}
                                      aria-label={`Toggle ${DEBUG_ACTION_DEFINITIONS[actionId].label}`}
                                    />
                                    <div class="min-w-0">
                                      <p class="text-sm font-medium text-foreground">
                                        {DEBUG_ACTION_DEFINITIONS[actionId].label}
                                      </p>
                                      <p class="mt-1 text-xs leading-5 text-muted-foreground">
                                        {DEBUG_ACTION_DEFINITIONS[actionId].description}
                                      </p>
                                    </div>
                                  </div>
                                {/each}
                              </div>
                            </div>
                          </div>
                        </div>
                      {/each}
                    </div>
                  </div>

                  <div class="grid gap-3 sm:grid-cols-2">
                    <Button
                      class="w-full rounded-2xl"
                      type="button"
                      onclick={handleNativeSwitch}
                      disabled={!selectedLanguage || panelBusy || !canRunNativeSwitch}
                    >
                      <LanguagesIcon class="size-4" />
                      {actionLoading === "switch" ? "Running native..." : "Native Switch"}
                    </Button>

                    <Button
                      class="w-full rounded-2xl"
                      variant="outline"
                      type="button"
                      onclick={handleForceFallback}
                      disabled={!selectedLanguage || panelBusy || !canRunFallbackTranslation}
                    >
                      <ActivityIcon class="size-4" />
                      {actionLoading === "fallback" ? "Forcing fallback..." : "Force Fallback"}
                    </Button>

                    <Button
                      class="w-full rounded-2xl"
                      variant="outline"
                      type="button"
                      onclick={handleRefresh}
                      disabled={panelBusy}
                    >
                      <RefreshCwIcon class={`size-4 ${snapshotLoading ? "animate-spin" : ""}`} />
                      Refresh Analysis
                    </Button>

                    <Button
                      class="w-full rounded-2xl"
                      variant="outline"
                      type="button"
                      onclick={handleClearCaches}
                      disabled={panelBusy}
                    >
                      <Trash2Icon class="size-4" />
                      {actionLoading === "clear" ? "Clearing caches..." : "Clear Page Caches"}
                    </Button>
                  </div>

                  <div class="grid grid-cols-2 gap-2">
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Native test</span>
                      <strong>{canRunNativeSwitch ? "Enabled" : "Disabled"}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Fallback providers</span>
                      <strong>
                        {canRunFallbackTranslation
                          ? enabledTranslationProviders.map((providerId) => formatProviderName(providerId)).join(", ")
                          : "None"}
                      </strong>
                    </div>
                  </div>

                  <div class="rounded-2xl border border-border/70 bg-accent/35 p-4">
                    <p class="debug-console-eyebrow">Latest route decision</p>
                    <p class="mt-2 text-sm leading-6 text-foreground">
                      {latestRouteDecision}
                    </p>
                    {#if routeExplanation.selectedProvider}
                      <p class="mt-2 text-xs text-muted-foreground">
                        selected provider: {routeExplanation.selectedProvider}
                      </p>
                    {/if}
                  </div>
                </CardContent>
              </Card>
            </Tabs.Content>

            <Tabs.Content value="diagnostics" class="space-y-4">
              <Card class="border-border/80 bg-background/85 shadow-sm">
                <CardHeader>
                  <CardTitle class="text-base">Capability snapshot</CardTitle>
                  <CardDescription>
                    Raw resolver output for the current page, including hints used by the native switcher.
                  </CardDescription>
                </CardHeader>
                <CardContent class="space-y-4">
                  <div class="grid grid-cols-2 gap-3">
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Source</span>
                      <strong>{detectionSourceLabel}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Switch mode</span>
                      <strong>{formatRuntimeLabel(snapshot.capability.switchMode ?? "unknown")}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Page language</span>
                      <strong>{snapshot.capability.pageLang ?? "unknown"}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Confidence</span>
                      <strong>{confidenceLabel}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Strategy</span>
                      <strong>{strategyLabel}</strong>
                    </div>
                    <div class="debug-metric-card">
                      <span class="debug-summary-label">Stage</span>
                      <strong>{stageLabel}</strong>
                    </div>
                  </div>

                  <div class="space-y-2">
                    <p class="debug-console-eyebrow">Supported site languages</p>
                    <div class="flex flex-wrap gap-2">
                      {#if snapshot.capability.supportedLanguages.length === 0}
                        <Badge variant="outline">No site languages resolved</Badge>
                      {:else}
                        {#each snapshot.capability.supportedLanguages as language (language.code)}
                          <Badge
                            variant="outline"
                            class={`rounded-full px-2.5 py-1 ${
                              language.active
                                ? "border-primary/30 bg-primary/10 text-primary"
                                : language.available
                                  ? "bg-secondary/60"
                                  : "bg-background/80"
                            }`}
                          >
                            {language.label}
                          </Badge>
                        {/each}
                      {/if}
                    </div>
                  </div>

                  <div class="grid gap-3 sm:grid-cols-2">
                    <div class="rounded-2xl border border-border/70 bg-accent/25 p-4">
                      <p class="debug-console-eyebrow">Detector hits</p>
                      <div class="mt-3 flex flex-wrap gap-2">
                        {#if detectorHits.length === 0}
                          <Badge variant="outline">No detectors recorded</Badge>
                        {:else}
                          {#each detectorHits as hit (hit)}
                            <Badge variant="outline" class="rounded-full px-2.5 py-1">
                              {formatRuntimeLabel(hit)}
                            </Badge>
                          {/each}
                        {/if}
                      </div>
                    </div>

                    <div class="rounded-2xl border border-border/70 bg-accent/25 p-4">
                      <p class="debug-console-eyebrow">Selector hints</p>
                      <div class="mt-3 space-y-2 text-sm">
                        <p>
                          <span class="font-medium text-foreground">Trigger:</span>
                          <code class="ml-2 text-xs text-muted-foreground">
                            {snapshot.capability.triggerSelectorHint ?? "unavailable"}
                          </code>
                        </p>
                        <p>
                          <span class="font-medium text-foreground">Item:</span>
                          <code class="ml-2 text-xs text-muted-foreground">
                            {snapshot.capability.itemSelectorHint ?? "unavailable"}
                          </code>
                        </p>
                      </div>
                    </div>
                  </div>

                  <div class="rounded-2xl border border-border/70 bg-accent/25 p-4">
                    <p class="debug-console-eyebrow">Detection evidence</p>
                    <div class="mt-3 flex flex-wrap gap-2">
                      {#if detectionEvidence.length === 0}
                        <Badge variant="outline">No evidence captured</Badge>
                      {:else}
                        {#each detectionEvidence as item (`diagnostic-evidence:${item}`)}
                          <Badge variant="outline" class="rounded-full px-2.5 py-1">
                            {item}
                          </Badge>
                        {/each}
                      {/if}
                    </div>
                  </div>

                  <div class="rounded-2xl border border-border/70 bg-accent/25 p-4">
                    <p class="debug-console-eyebrow">Locale map</p>
                    <div class="mt-3 flex flex-wrap gap-2">
                      {#if localeMapEntries.length === 0}
                        <Badge variant="outline">No locale map entries</Badge>
                      {:else}
                        {#each localeMapEntries as [sourceCode, targetCode] (`${sourceCode}:${targetCode}`)}
                          <Badge variant="outline" class="rounded-full px-2.5 py-1">
                            {sourceCode} -> {targetCode}
                          </Badge>
                        {/each}
                      {/if}
                    </div>
                  </div>

                  <div class="space-y-3 rounded-2xl border border-border/70 bg-accent/20 p-4">
                    <div>
                      <p class="debug-console-eyebrow">Latest route trace</p>
                      <p class="mt-2 text-sm leading-6 text-foreground">{latestRouteDecision}</p>
                      {#if routeExplanation.supportingDetail}
                        <p class="mt-2 text-xs text-muted-foreground">{routeExplanation.supportingDetail}</p>
                      {/if}
                    </div>

                    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      <div class="debug-metric-card">
                        <span class="debug-summary-label">Selected provider</span>
                        <strong>{routeExplanation.selectedProvider ?? "No provider selected yet"}</strong>
                      </div>
                      <div class="debug-metric-card">
                        <span class="debug-summary-label">Selection reason</span>
                        <strong>{snapshot.runtime.selectionReason ?? "No route selection reason recorded"}</strong>
                      </div>
                      <div class="debug-metric-card">
                        <span class="debug-summary-label">Failure reason</span>
                        <strong>{snapshot.runtime.failureReason ?? "No blocking failure reason recorded"}</strong>
                      </div>
                      <div class="debug-metric-card">
                        <span class="debug-summary-label">Outcome</span>
                        <strong>{formatRuntimeLabel(latestRouteTrace?.outcome ?? "unknown")}</strong>
                      </div>
                    </div>

                    <div class="space-y-2">
                      <p class="debug-console-eyebrow">Provider attempts</p>
                      <p class="text-xs text-muted-foreground">
                        Each attempt shows a reason code plus one sentence so blocked by policy, setup required, unsupported here, and degraded paths stay readable.
                      </p>
                      {#if routeAttempts.length === 0}
                        <Badge variant="outline">No provider attempts recorded yet</Badge>
                      {:else}
                        <div class="space-y-2">
                          {#each routeAttempts as attempt, index (`${attempt.providerId}-${attempt.reasonCode}-${index}`)}
                            <div class="rounded-2xl border border-border/60 bg-background/70 p-3 text-sm">
                              <div class="flex flex-wrap items-center gap-2">
                                <strong>{attempt.providerLabel}</strong>
                                <Badge variant="outline">reason code: {attempt.reasonCode}</Badge>
                              </div>
                              <p class="mt-2 leading-6 text-muted-foreground">{attempt.humanReadable}</p>
                              {#if attempt.supportingDetail}
                                <p class="mt-2 text-xs text-muted-foreground">{attempt.supportingDetail}</p>
                              {/if}
                            </div>
                          {/each}
                        </div>
                      {/if}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card class="border-border/80 bg-background/85 shadow-sm">
                <CardHeader>
                  <CardTitle class="text-base">Provider readiness</CardTitle>
                  <CardDescription>
                    Current provider availability for this page and current language pair.
                  </CardDescription>
                </CardHeader>
                <CardContent class="space-y-3">
                  {#each snapshot.providers as provider (provider.id)}
                    <div class="rounded-2xl border border-border/70 bg-accent/20 p-4">
                      <div class="flex items-start justify-between gap-3">
                        <div>
                          <p class="text-sm font-semibold text-foreground">{provider.name}</p>
                          <p class="mt-1 text-sm leading-6 text-muted-foreground">
                            {provider.readinessSentence}
                          </p>
                          <p class="mt-2 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                            provider class: {provider.providerClass}
                          </p>
                          <p class="mt-2 text-sm text-muted-foreground">
                            <span class="font-medium text-foreground">Next action:</span>
                            <span class="ml-2">{provider.nextAction}</span>
                          </p>
                          <p class="mt-2 text-xs text-muted-foreground">{provider.supportingDetail}</p>
                        </div>
                        <Badge variant="outline" class="rounded-full px-2.5 py-1">
                          {provider.state}
                        </Badge>
                      </div>
                    </div>
                  {/each}
                </CardContent>
              </Card>

              <Card class="border-border/80 bg-background/85 shadow-sm">
                <CardHeader>
                  <CardTitle class="text-base">Cache counters</CardTitle>
                  <CardDescription>
                    Storage-backed counts currently visible to the runtime.
                  </CardDescription>
                </CardHeader>
                <CardContent class="grid gap-3 sm:grid-cols-3">
                  <div class="debug-cache-card">
                    <span class="debug-summary-label">Capability</span>
                    <strong>{snapshot.cacheSummary.capability.entries}</strong>
                    <p class="text-xs text-muted-foreground">
                      {snapshot.cacheSummary.capability.hits} hits · {snapshot.cacheSummary.capability.misses} misses
                    </p>
                  </div>
                  <div class="debug-cache-card">
                    <span class="debug-summary-label">Recipe</span>
                    <strong>{snapshot.cacheSummary.recipe.entries}</strong>
                    <p class="text-xs text-muted-foreground">
                      {snapshot.cacheSummary.recipe.hits} hits · {snapshot.cacheSummary.recipe.misses} misses
                    </p>
                  </div>
                  <div class="debug-cache-card">
                    <span class="debug-summary-label">Translation</span>
                    <strong>{snapshot.cacheSummary.translation.entries}</strong>
                    <p class="text-xs text-muted-foreground">
                      {snapshot.cacheSummary.translation.hits} hits · {snapshot.cacheSummary.translation.misses} misses
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Tabs.Content>

            <Tabs.Content value="logs" class="space-y-4">
              <Card class="border-border/80 bg-background/85 shadow-sm">
                <CardHeader>
                  <CardTitle class="text-base">Latest action</CardTitle>
                  <CardDescription>
                    The most recent local operation issued from this panel.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {#if lastActionResult}
                    <div class="rounded-2xl border border-border/70 bg-accent/25 p-4">
                      <div class="flex items-center justify-between gap-3">
                        <div>
                          <p class="text-sm font-semibold text-foreground">
                            {lastActionResult.kind.replace(/-/g, " ")}
                          </p>
                          <p class="mt-1 text-xs text-muted-foreground">
                            {formatTime(lastActionResult.createdAt)}
                          </p>
                        </div>
                        <Badge variant="outline" class="rounded-full px-2.5 py-1">
                          {formatStatusLabel(lastActionResult.status)}
                        </Badge>
                      </div>
                      <p class="mt-3 text-sm leading-6 text-foreground">
                        {lastActionResult.detail}
                      </p>
                    </div>
                  {:else}
                    <div class="rounded-2xl border border-dashed border-border/70 px-4 py-5 text-sm text-muted-foreground">
                      No panel action has run yet in this session.
                    </div>
                  {/if}
                </CardContent>
              </Card>

              <Card class="border-border/80 bg-background/85 shadow-sm">
                <CardHeader>
                  <CardTitle class="text-base">Provider selection trail</CardTitle>
                  <CardDescription>
                    Most recent provider choice recorded by runtime metrics.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {#if snapshot.lastProviderSelection}
                    <div class="rounded-2xl border border-border/70 bg-accent/25 p-4">
                      <div class="flex items-center justify-between gap-3">
                        <p class="text-sm font-semibold text-foreground">
                          {formatProviderName(snapshot.lastProviderSelection.providerId)}
                        </p>
                        <p class="text-xs text-muted-foreground">
                          {formatTime(snapshot.lastProviderSelection.createdAt)}
                        </p>
                      </div>
                      <p class="mt-3 text-sm leading-6 text-foreground">
                        {snapshot.lastProviderSelection.reason}
                      </p>
                    </div>
                  {:else}
                    <div class="rounded-2xl border border-dashed border-border/70 px-4 py-5 text-sm text-muted-foreground">
                      No provider decision has been captured yet.
                    </div>
                  {/if}
                </CardContent>
              </Card>

              <Card class="border-border/80 bg-background/85 shadow-sm">
                <CardHeader>
                  <CardTitle class="text-base">Relevant runtime logs</CardTitle>
                  <CardDescription>
                    Logs filtered to the current tab id and page URL.
                  </CardDescription>
                </CardHeader>
                <CardContent class="space-y-3">
                  {#if snapshot.recentLogs.length === 0}
                    <div class="rounded-2xl border border-dashed border-border/70 px-4 py-5 text-sm text-muted-foreground">
                      No relevant logs were found for this page yet.
                    </div>
                  {:else}
                    {#each snapshot.recentLogs as log (log.id)}
                      <div class="rounded-2xl border border-border/70 bg-accent/20 p-4">
                        <div class="flex items-center justify-between gap-3">
                          <div class="flex items-center gap-2">
                            <Badge variant="outline" class="rounded-full px-2.5 py-1">
                              {log.level}
                            </Badge>
                            <span class="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                              {log.scope}
                            </span>
                          </div>
                          <span class="text-xs text-muted-foreground">{formatTime(log.createdAt)}</span>
                        </div>
                        <p class="mt-3 text-sm font-medium text-foreground">{log.message}</p>
                        {#if log.payload}
                          <pre class="mt-3 overflow-x-auto rounded-xl border border-border/70 bg-background/80 p-3 text-xs leading-5 text-muted-foreground">{formatPayload(log.payload)}</pre>
                        {/if}
                      </div>
                    {/each}
                  {/if}
                </CardContent>
              </Card>
            </Tabs.Content>
          </Tabs.Root>
        </div>
      </ScrollArea>
    </div>
  </Sheet.Content>
</Sheet.Root>

<style>
  :global(.debug-console-trigger) {
    background:
      radial-gradient(circle at top left, hsl(var(--primary) / 0.14), transparent 48%),
      linear-gradient(135deg, hsl(var(--background) / 0.96), hsl(var(--background) / 0.9));
  }

  .debug-console-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 9999px;
    border: 1px solid hsl(var(--primary) / 0.2);
    background:
      linear-gradient(180deg, hsl(var(--secondary) / 0.92), hsl(var(--background) / 0.9));
    color: hsl(var(--primary));
    box-shadow: inset 0 1px 0 hsl(var(--background) / 0.8);
  }

  .debug-console-eyebrow {
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: hsl(var(--primary));
  }

  .debug-summary-tile,
  .debug-metric-card,
  .debug-cache-card {
    display: flex;
    min-height: 4.5rem;
    flex-direction: column;
    justify-content: space-between;
    gap: 0.5rem;
    border-radius: 1rem;
    border: 1px solid hsl(var(--border) / 0.7);
    background: linear-gradient(180deg, hsl(var(--background) / 0.92), hsl(var(--accent) / 0.48));
    padding: 0.9rem;
  }

  .debug-summary-tile strong,
  .debug-metric-card strong,
  .debug-cache-card strong {
    font-size: 0.95rem;
    line-height: 1.25rem;
    color: hsl(var(--foreground));
  }

  .debug-summary-label {
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: hsl(var(--muted-foreground));
  }
</style>
