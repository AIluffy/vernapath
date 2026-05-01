<script lang="ts">
  import { onMount, tick } from "svelte";
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import LanguagesIcon from "@lucide/svelte/icons/languages";
  import ActivityIcon from "@lucide/svelte/icons/activity";
  import { Button } from "~/components/ui/button/index.js";
  import { Checkbox } from "~/components/ui/checkbox/index.js";
  import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";
  import { COMMON_LANGUAGE_OPTIONS } from "~/lib/domains/language/common-language-options";
  import type {
    LanguageUiStatus,
    ResolvedLanguageEntry,
    SiteLanguageCapability,
  } from "~/lib/domains/language/types";
  import {
    DEBUG_ACTION_DEFINITIONS,
    DEBUG_ACTION_PROVIDER_GROUPS,
    getDebugTranslationProviderIds,
    normalizeDebugActionIds,
    type DebugActionId,
  } from "~/lib/support/debug/actions";
  import { subscribeLanguageStatus } from "~/lib/platform/messaging/content-handlers";
  import {
    requestLanguageSwitch,
    requestOpenDashboard,
    requestProviderModels,
    requestTranslationFallback,
  } from "~/lib/platform/messaging/rpc";
  import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
  import {
    getSettings,
    setDebugEnabledActions,
    setPreferredOllamaModel,
    type ExtensionSettings,
  } from "~/lib/platform/storage/settings";
  import PanelLanguageSelector from "./PanelLanguageSelector.svelte";
  import StatusBadge from "./StatusBadge.svelte";

  interface Props {
    capability: SiteLanguageCapability;
    entries?: ResolvedLanguageEntry[];
    defaultTargetLanguage?: string;
  }

  interface DragState {
    pointerId: number;
    offsetX: number;
    offsetY: number;
    hasMoved: boolean;
    source: HTMLElement | null;
  }

  const VIEWPORT_MARGIN = 16;
  const DRAG_THRESHOLD = 4;

  let { capability, entries = [], defaultTargetLanguage }: Props = $props();

  function createEmptyCapability(): SiteLanguageCapability {
    return {
      supportedLanguages: [],
      confidence: 0,
      switchMode: "unknown",
    };
  }

  function getConfiguredSelection(code?: string): string {
    if (code && COMMON_LANGUAGE_OPTIONS.some((option) => option.code === code)) {
      return code;
    }

    return COMMON_LANGUAGE_OPTIONS[0]?.code ?? "";
  }

  function getInitialStatus(options: ResolvedLanguageEntry[]): LanguageUiStatus {
    return options.some((entry) => entry.available) ? "idle" : "failed";
  }

  function formatModeLabel(mode?: SiteLanguageCapability["switchMode"]): string {
    return (mode ?? "unknown").replace(/-/g, " ");
  }

  function formatCapabilitySourceLabel(source?: SiteLanguageCapability["capabilitySource"]): string {
    if (!source) {
      return "live scan";
    }

    return source.replace(/\+/g, " + ").replace(/-/g, " ");
  }

  const initialState = (() => {
    const nextEntries = [...entries];

    return {
      capability: capability ?? createEmptyCapability(),
      entries: nextEntries,
      selectedLanguage: getConfiguredSelection(defaultTargetLanguage),
      status: getInitialStatus(nextEntries),
    };
  })();

  let isApplying = $state(false);
  let isTestingNative = $state(false);
  let isTestingFallback = $state(false);
  let isOpeningDashboard = $state(false);
  let isExpanded = $state(false);
  let currentCapability = $state<SiteLanguageCapability>(initialState.capability);
  let currentEntries = $state<ResolvedLanguageEntry[]>(initialState.entries);
  let selectedLanguage = $state(initialState.selectedLanguage);
  let status = $state<LanguageUiStatus>(initialState.status);
  let statusDetail = $state("");
  let enabledDebugActions = $state<DebugActionId[]>([]);
  let ollamaModels = $state<string[]>([]);
  let selectedOllamaModel = $state<string>("");
  let ollamaModelsLoading = $state(false);
  let launcherElement = $state<HTMLDivElement | null>(null);
  let launcherX = $state(0);
  let launcherY = $state(0);
  let hasMeasuredPosition = $state(false);
  let dragState = $state<DragState | null>(null);
  let suppressTriggerClick = $state(false);

  const availableEntries = $derived(currentEntries.filter((entry) => entry.available));
  const activeLanguage = $derived(
    currentEntries.find((entry) => entry.active)?.label ??
      currentCapability.pageLang ??
      "unknown",
  );
  const switchModeLabel = $derived(formatModeLabel(currentCapability.switchMode));
  const capabilitySourceLabel = $derived(
    formatCapabilitySourceLabel(currentCapability.capabilitySource),
  );
  const confidenceScore = $derived(
    Math.max(0, Math.min(100, Math.round((currentCapability.confidence ?? 0) * 100))),
  );
  const choiceCountLabel = $derived(
    `${availableEntries.length} ${availableEntries.length === 1 ? "choice" : "choices"}`,
  );
  const launcherInlineStyle = $derived(
    hasMeasuredPosition
      ? `position: fixed; left: ${launcherX}px; top: ${launcherY}px;`
      : undefined,
  );
  const enabledTranslationProviders = $derived(getDebugTranslationProviderIds(enabledDebugActions));
  const canRunNativeSwitchTest = $derived(enabledDebugActions.includes("native.switch"));
  const canRunFallbackTest = $derived(enabledTranslationProviders.length > 0);
  const testWhitelistEmpty = $derived(enabledDebugActions.length === 0);

  function applyLanguageState(
    nextCapability: SiteLanguageCapability,
    nextEntries: ResolvedLanguageEntry[],
    nextStatus: LanguageUiStatus = getInitialStatus(nextEntries),
    nextDetail = "",
  ) {
    currentCapability = nextCapability;
    currentEntries = nextEntries;
    selectedLanguage = getConfiguredSelection(selectedLanguage);
    status = nextStatus;
    statusDetail = nextDetail;
  }

  function syncSettings(settings: ExtensionSettings): void {
    enabledDebugActions = normalizeDebugActionIds(settings.debugEnabledActions);
    selectedOllamaModel = settings.preferredOllamaModel || settings.ollamaBaseUrl ? '' : '';
  }

  async function loadOllamaModels(): Promise<void> {
    if (ollamaModelsLoading) {
      return;
    }

    ollamaModelsLoading = true;
    try {
      const settings = await getSettings();
      const result = await requestProviderModels("ollama", settings.ollamaBaseUrl);
      ollamaModels = result.models;
      if (!selectedOllamaModel) {
        selectedOllamaModel = settings.preferredOllamaModel || result.detectedModel || '';
      }
    } catch {
      ollamaModels = [];
    } finally {
      ollamaModelsLoading = false;
    }
  }

  async function handleOllamaModelChange(model: string): Promise<void> {
    selectedOllamaModel = model;
    await setPreferredOllamaModel(model);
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
    const normalized = normalizeDebugActionIds(nextActions);
    enabledDebugActions = normalized;
    await setDebugEnabledActions(normalized);
  }

  async function toggleDebugAction(actionId: DebugActionId): Promise<void> {
    const nextActions = enabledDebugActions.includes(actionId)
      ? enabledDebugActions.filter((candidate) => candidate !== actionId)
      : [...enabledDebugActions, actionId];

    await applyDebugWhitelist(nextActions);
  }

  async function toggleProviderGroup(actionIds: DebugActionId[]): Promise<void> {
    const { checked } = getGroupSelectionState(actionIds);
    const retained = enabledDebugActions.filter((actionId) => !actionIds.includes(actionId));
    const nextActions = checked ? retained : [...retained, ...actionIds];

    await applyDebugWhitelist(nextActions);
  }

  function handleDocumentPointerDown(event: PointerEvent) {
    if (!isExpanded || !launcherElement || dragState) {
      return;
    }

    if (event.composedPath().includes(launcherElement)) {
      return;
    }

    isExpanded = false;
  }

  function clampLauncherPosition(nextX: number, nextY: number) {
    if (!launcherElement) {
      return { x: nextX, y: nextY };
    }

    const { width, height } = launcherElement.getBoundingClientRect();
    const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
    const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);

    return {
      x: Math.min(Math.max(VIEWPORT_MARGIN, nextX), maxX),
      y: Math.min(Math.max(VIEWPORT_MARGIN, nextY), maxY),
    };
  }

  function syncLauncherPositionToViewport() {
    if (!hasMeasuredPosition) {
      return;
    }

    const nextPosition = clampLauncherPosition(launcherX, launcherY);
    launcherX = nextPosition.x;
    launcherY = nextPosition.y;
  }

  async function initializeLauncherPosition() {
    if (hasMeasuredPosition || !launcherElement) {
      return;
    }

    await tick();

    if (!launcherElement) {
      return;
    }

    const rect = launcherElement.getBoundingClientRect();
    const nextPosition = clampLauncherPosition(rect.left, rect.top);
    launcherX = nextPosition.x;
    launcherY = nextPosition.y;
    hasMeasuredPosition = true;
  }

  function startDrag(event: PointerEvent) {
    if (event.button !== 0 || !launcherElement) {
      return;
    }

    if (!hasMeasuredPosition) {
      const rect = launcherElement.getBoundingClientRect();
      launcherX = rect.left;
      launcherY = rect.top;
      hasMeasuredPosition = true;
    }

    const source = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    source?.setPointerCapture(event.pointerId);

    dragState = {
      pointerId: event.pointerId,
      offsetX: event.clientX - launcherX,
      offsetY: event.clientY - launcherY,
      hasMoved: false,
      source,
    };

    event.preventDefault();
  }

  function handleDocumentPointerMove(event: PointerEvent) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }

    const nextPosition = clampLauncherPosition(
      event.clientX - dragState.offsetX,
      event.clientY - dragState.offsetY,
    );
    const movedEnough =
      dragState.hasMoved ||
      Math.hypot(nextPosition.x - launcherX, nextPosition.y - launcherY) >= DRAG_THRESHOLD;

    launcherX = nextPosition.x;
    launcherY = nextPosition.y;

    if (movedEnough && !dragState.hasMoved) {
      suppressTriggerClick = true;
      dragState = { ...dragState, hasMoved: true };
    }
  }

  function releaseDrag(event: PointerEvent) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }

    dragState.source?.releasePointerCapture(event.pointerId);
    dragState = null;
  }

  async function setExpanded(nextExpanded: boolean) {
    isExpanded = nextExpanded;
    await tick();
    syncLauncherPositionToViewport();
  }

  onMount(() => {
    const unsubscribe = subscribeLanguageStatus((payload) => {
      status = payload.status;
      statusDetail = payload.detail ?? "";
      if (payload.status !== "switching") {
        isApplying = false;
        isTestingNative = false;
        isTestingFallback = false;
      }
    });
    const resizeObserver =
      typeof ResizeObserver !== "undefined" && launcherElement
        ? new ResizeObserver(() => {
            if (!hasMeasuredPosition) {
              return;
            }

            syncLauncherPositionToViewport();
          })
        : null;

    if (resizeObserver && launcherElement) {
      resizeObserver.observe(launcherElement);
    }

    document.addEventListener("pointerdown", handleDocumentPointerDown);
    document.addEventListener("pointermove", handleDocumentPointerMove);
    document.addEventListener("pointerup", releaseDrag);
    document.addEventListener("pointercancel", releaseDrag);
    window.addEventListener("resize", syncLauncherPositionToViewport);
    void getSettings().then(syncSettings);
    void loadOllamaModels();
    void initializeLauncherPosition();

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName !== "local" || !(STORAGE_KEYS.settings in changes)) {
        return;
      }

      const nextSettings = changes[STORAGE_KEYS.settings]?.newValue as
        | ExtensionSettings
        | undefined;
      if (!nextSettings) {
        return;
      }

      syncSettings(nextSettings);
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      unsubscribe();
      resizeObserver?.disconnect();
      document.removeEventListener("pointerdown", handleDocumentPointerDown);
      document.removeEventListener("pointermove", handleDocumentPointerMove);
      document.removeEventListener("pointerup", releaseDrag);
      document.removeEventListener("pointercancel", releaseDrag);
      window.removeEventListener("resize", syncLauncherPositionToViewport);
      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  });

  async function handleApply() {
    if (!selectedLanguage || isApplying) {
      return;
    }

    isApplying = true;
    try {
      const result = await requestLanguageSwitch(selectedLanguage);
      applyLanguageState(result.capability, result.entries, result.status);
      if (result.status === "success" || result.status === "fallback") {
        await setExpanded(false);
      }
    } catch (error: unknown) {
      status = "failed";
      statusDetail =
        error instanceof Error
          ? error.message
          : "Unable to switch language with the current route and provider setup.";
    } finally {
      isApplying = false;
    }
  }

  async function handleOpenDashboard() {
    if (isOpeningDashboard) {
      return;
    }

    isOpeningDashboard = true;
    try {
      await requestOpenDashboard("dashboard");
      await setExpanded(false);
    } finally {
      isOpeningDashboard = false;
    }
  }

  async function handleTestNativeSwitch() {
    if (!selectedLanguage || isTestingNative || !canRunNativeSwitchTest) {
      return;
    }

    isTestingNative = true;
    try {
      const result = await requestLanguageSwitch(selectedLanguage, {
        debugAllowedActions: enabledDebugActions,
      });
      applyLanguageState(result.capability, result.entries, result.status);
    } catch (error: unknown) {
      status = "failed";
      statusDetail =
        error instanceof Error ? error.message : "Native switch test failed.";
    } finally {
      isTestingNative = false;
    }
  }

  async function handleTestFallback() {
    if (!selectedLanguage || isTestingFallback || !canRunFallbackTest) {
      return;
    }

    isTestingFallback = true;
    try {
      const result = await requestTranslationFallback({
        targetLanguage: selectedLanguage,
        sourceLanguage: currentCapability.pageLang,
        debugAllowedActions: enabledDebugActions,
      });
      applyLanguageState(result.capability, result.entries, result.status);
    } catch (error: unknown) {
      status = "failed";
      statusDetail =
        error instanceof Error ? error.message : "Fallback translation test failed.";
    } finally {
      isTestingFallback = false;
    }
  }
</script>

<div
  bind:this={launcherElement}
  class="floating-launcher-root pointer-events-auto relative flex flex-col items-end gap-2.5"
  data-dragging={dragState ? "true" : "false"}
  style={launcherInlineStyle}
>
  <Button
    type="button"
    variant="outline"
    aria-expanded={isExpanded}
    class="floating-launcher-trigger floating-launcher-drag-handle group h-auto w-[min(22rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] items-stretch justify-start overflow-hidden rounded-[17px] border border-border/85 bg-background/96 p-0 text-left shadow-[0_16px_28px_-24px_rgba(15,23,42,0.34)] backdrop-blur-xl transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_18px_36px_-24px_rgba(15,23,42,0.42)]"
    onpointerdown={startDrag}
    onclick={() => {
      if (suppressTriggerClick) {
        suppressTriggerClick = false;
        return;
      }

      void setExpanded(!isExpanded);
    }}
  >
    <div class="floating-launcher-trigger-shell">
      <div class="floating-launcher-mark">
        <LanguagesIcon class="size-4.5" />
      </div>

      <div class="floating-launcher-copy">
        <div class="floating-launcher-title-row">
          <p class="floating-launcher-title">{activeLanguage}</p>
          <StatusBadge {status} />
        </div>

        <div class="floating-launcher-chip-row" aria-label="Launcher summary">
          <span class="floating-launcher-chip">Mode: {switchModeLabel}</span>
          <span class="floating-launcher-chip">{choiceCountLabel}</span>
        </div>
      </div>

      <div class="floating-launcher-chevron-shell" aria-hidden="true">
        <ChevronDownIcon
          class={`size-4 text-foreground transition-transform duration-200 ${
            isExpanded ? "rotate-180" : ""
          }`}
        />
      </div>
    </div>
  </Button>

  {#if isExpanded}
    <Card class="floating-launcher-panel flex max-h-[calc(100vh-2rem)] w-[min(23.5rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] flex-col border-border/85 bg-background/98 shadow-[0_20px_44px_-28px_rgba(15,23,42,0.42)] backdrop-blur-xl">
      <CardHeader class="gap-3 pb-3">
        <div class="floating-launcher-panel-header">
          <button
            type="button"
            class="floating-launcher-panel-heading floating-launcher-drag-handle"
            onpointerdown={startDrag}
          >
            <p class="floating-launcher-eyebrow">Page switcher</p>
            <div class="floating-launcher-panel-title-row">
              <CardTitle class="min-w-0 truncate text-[1.05rem] font-semibold leading-tight">
                {activeLanguage}
              </CardTitle>
              <StatusBadge {status} />
            </div>
          </button>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="rounded-[0.8rem] border border-border/80 bg-background"
            aria-label="Collapse launcher"
            onclick={() => {
              void setExpanded(false);
            }}
          >
            <ChevronDownIcon class="size-4 rotate-180 text-muted-foreground" />
          </Button>
        </div>

        <CardDescription class="text-[0.76rem] leading-[1.45] text-muted-foreground">
          Choose any common target language, or open the dashboard for full diagnostics.
        </CardDescription>
      </CardHeader>

      <CardContent class="floating-launcher-panel-content min-h-0 overflow-y-auto overscroll-contain grid gap-[0.85rem] pt-0 pb-1">
        <dl class="launcher-stats" aria-label="Language switch metadata">
          <div class="launcher-stat">
            <dt>Mode</dt>
            <dd>{switchModeLabel}</dd>
          </div>

          <div class="launcher-stat">
            <dt>Choices</dt>
            <dd>{choiceCountLabel}</dd>
          </div>

          <div class="launcher-stat">
            <dt>Confidence</dt>
            <dd>{confidenceScore}%</dd>
          </div>

          <div class="launcher-stat">
            <dt>Source</dt>
            <dd>{capabilitySourceLabel}</dd>
          </div>
        </dl>

        <section class="launcher-control" aria-label="Language switcher">
          <div class="launcher-section-head">
            <label
              class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
              for="floating-language-select"
            >
              Switch to
            </label>
            <p class="text-[12px] leading-5 text-muted-foreground">
              Use your configured target language or switch to another common language.
            </p>
          </div>

          <PanelLanguageSelector
            id="floating-language-select"
            bind:value={selectedLanguage}
            options={COMMON_LANGUAGE_OPTIONS}
            placeholder="Choose a language"
          />

          {#if statusDetail}
            <p class="text-[12px] leading-5 text-muted-foreground">
              {statusDetail}
            </p>
          {/if}
        </section>

        <section class="launcher-control" aria-label="Quick test whitelist">
          <div class="launcher-section-head">
            <p class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Quick tests
            </p>
            <p class="text-[12px] leading-5 text-muted-foreground">
              These controls only affect test actions below. Normal apply switch keeps the default route.
            </p>
          </div>

          {#if testWhitelistEmpty}
            <div class="launcher-test-notice">
              Enable at least one test action before running native or fallback tests.
            </div>
          {/if}

          <div class="launcher-test-groups">
            {#each DEBUG_ACTION_PROVIDER_GROUPS as group (group.id)}
              {@const groupState = getGroupSelectionState(group.actionIds)}
              <div class="launcher-test-group">
                <div class="launcher-test-group-header">
                  <label class="launcher-test-checkbox-row">
                    <Checkbox
                      checked={groupState.checked}
                      indeterminate={groupState.indeterminate}
                      onclick={() => void toggleProviderGroup(group.actionIds)}
                      aria-label={`Toggle ${group.label} test actions`}
                    />
                    <span class="launcher-test-group-copy">
                      <span class="launcher-test-group-title">{group.label}</span>
                      <span class="launcher-test-group-description">{group.description}</span>
                    </span>
                  </label>
                  <span class="floating-launcher-chip">
                    {group.actionIds.filter((actionId) => enabledDebugActions.includes(actionId)).length}/{group.actionIds.length}
                  </span>
                </div>

                <div class="launcher-test-action-list">
                  {#each group.actionIds as actionId (actionId)}
                    <label class="launcher-test-checkbox-row launcher-test-action-row">
                      <Checkbox
                        checked={enabledDebugActions.includes(actionId)}
                        onclick={() => void toggleDebugAction(actionId)}
                        aria-label={`Toggle ${DEBUG_ACTION_DEFINITIONS[actionId].label}`}
                      />
                      <span class="launcher-test-group-copy">
                        <span class="launcher-test-group-title">
                          {DEBUG_ACTION_DEFINITIONS[actionId].label}
                        </span>
                        <span class="launcher-test-group-description">
                          {DEBUG_ACTION_DEFINITIONS[actionId].description}
                        </span>
                      </span>
                    </label>
                  {/each}
                </div>

                {#if group.id === "ollama"}
                  <div class="launcher-test-model-select">
                    <label class="launcher-test-model-label" for="ollama-model-select">
                      <span class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Model</span>
                    </label>
                    <div class="launcher-test-model-control">
                      {#if ollamaModelsLoading}
                        <span class="text-[11px] text-muted-foreground">Loading models…</span>
                      {:else if ollamaModels.length > 0}
                        <select
                          id="ollama-model-select"
                          class="launcher-model-dropdown"
                          value={selectedOllamaModel}
                          onchange={(event) => void handleOllamaModelChange((event.target as HTMLSelectElement).value)}
                        >
                          <option value="">Auto-detect</option>
                          {#each ollamaModels as model (model)}
                            <option value={model} selected={model === selectedOllamaModel}>
                              {model}
                            </option>
                          {/each}
                        </select>
                      {:else}
                        <span class="text-[11px] text-muted-foreground">
                          {selectedOllamaModel || "No models detected"}
                        </span>
                      {/if}
                    </div>
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        </section>
      </CardContent>

      <CardFooter class="grid gap-[0.6rem] border-t border-border/78 bg-transparent pt-[0.9rem]">
        <div class="grid w-full gap-2">
          <Button
            class="h-10 w-full rounded-[14px] font-semibold shadow-[0_12px_20px_-16px_hsl(var(--primary)/0.9)]"
            type="button"
            onclick={handleApply}
            disabled={!selectedLanguage || isApplying}
          >
            {isApplying ? "Switching..." : "Apply Switch"}
          </Button>

          <div class="grid gap-2 sm:grid-cols-2">
            <Button
              variant="outline"
              class="h-10 w-full rounded-[14px] border-border/80 bg-transparent shadow-none"
              type="button"
              onclick={handleTestNativeSwitch}
              disabled={!selectedLanguage || isTestingNative || !canRunNativeSwitchTest}
            >
              <LanguagesIcon class="size-4" />
              {isTestingNative ? "Testing native..." : "Test Native"}
            </Button>

            <Button
              variant="outline"
              class="h-10 w-full rounded-[14px] border-border/80 bg-transparent shadow-none"
              type="button"
              onclick={handleTestFallback}
              disabled={!selectedLanguage || isTestingFallback || !canRunFallbackTest}
            >
              <ActivityIcon class="size-4" />
              {isTestingFallback ? "Testing fallback..." : "Test Fallback"}
            </Button>
          </div>

          <Button
            variant="outline"
            class="h-10 w-full rounded-[14px] border-border/80 bg-transparent shadow-none"
            type="button"
            onclick={handleOpenDashboard}
            disabled={isOpeningDashboard}
          >
            {isOpeningDashboard ? "Opening..." : "Open Dashboard"}
          </Button>
        </div>

        <p class="floating-launcher-hint">
          Full evidence and failure detail stay in the dashboard.
        </p>
      </CardFooter>
    </Card>
  {/if}
</div>

<style>
  .floating-launcher-root {
    align-self: flex-end;
  }

  .floating-launcher-root[data-dragging="true"] {
    user-select: none;
  }

  :global(.floating-launcher-trigger) {
    position: relative;
    isolation: isolate;
    background:
      linear-gradient(180deg, hsl(var(--background)), hsl(var(--background) / 0.98));
  }

  :global(.floating-launcher-trigger::after) {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 0;
    background:
      linear-gradient(90deg, hsl(var(--primary) / 0.1), transparent 34%),
      linear-gradient(180deg, transparent, hsl(var(--foreground) / 0.02));
    opacity: 0.95;
    pointer-events: none;
  }

  .floating-launcher-trigger-shell {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0.75rem;
    width: 100%;
    padding: 0.7rem 0.8rem;
    align-items: center;
  }

  .floating-launcher-copy {
    display: grid;
    gap: 0.35rem;
    min-width: 0;
  }

  .floating-launcher-title-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    justify-content: space-between;
  }

  .floating-launcher-title {
    margin: 0;
    min-width: 0;
    font-size: 0.94rem;
    font-weight: 700;
    line-height: 1.15;
    color: hsl(var(--foreground));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .floating-launcher-chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    min-width: 0;
  }

  :global(.floating-launcher-panel) {
    transform-origin: top right;
    overflow: hidden;
    animation: launcher-panel-in 180ms cubic-bezier(0.22, 1, 0.36, 1);
    background:
      linear-gradient(180deg, hsl(var(--background)), hsl(var(--background) / 0.985));
  }

  .floating-launcher-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.9rem;
    border: 1px solid hsl(var(--primary) / 0.16);
    background:
      linear-gradient(180deg, hsl(var(--primary) / 0.08), hsl(var(--background)));
    color: hsl(var(--primary));
    box-shadow:
      inset 0 1px 0 hsl(var(--background) / 0.92),
      0 6px 12px -12px hsl(var(--primary) / 0.65);
  }

  .floating-launcher-chip {
    display: inline-flex;
    align-items: center;
    min-width: 0;
    padding: 0.18rem 0.45rem;
    border: 1px solid hsl(var(--border) / 0.82);
    border-radius: 999px;
    background: hsl(var(--muted) / 0.4);
    color: hsl(var(--foreground) / 0.82);
    font-size: 0.66rem;
    font-weight: 600;
    line-height: 1.1;
    letter-spacing: 0.02em;
    text-transform: capitalize;
    white-space: nowrap;
  }

  .floating-launcher-chevron-shell {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 1.9rem;
    border: 1px solid hsl(var(--border) / 0.84);
    border-radius: 0.8rem;
    background: hsl(var(--background));
    box-shadow: inset 0 1px 0 hsl(var(--background) / 0.96);
  }

  .floating-launcher-eyebrow {
    margin: 0;
    font-size: 0.58rem;
    font-weight: 700;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: hsl(var(--primary));
  }

  .floating-launcher-panel-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .floating-launcher-drag-handle {
    cursor: grab;
    touch-action: none;
  }

  .floating-launcher-root[data-dragging="true"] .floating-launcher-drag-handle {
    cursor: grabbing;
  }

  .floating-launcher-panel-heading {
    display: grid;
    gap: 0.3rem;
    min-width: 0;
    border: 0;
    padding: 0;
    background: transparent;
    text-align: left;
  }

  .floating-launcher-panel-title-row {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    min-width: 0;
  }

  .launcher-stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0;
    margin: 0;
    border: 1px solid hsl(var(--border) / 0.8);
    border-radius: 0.95rem;
    overflow: hidden;
    background: hsl(var(--muted) / 0.16);
  }

  .launcher-stat {
    display: grid;
    gap: 0.2rem;
    padding: 0.7rem 0.8rem;
    min-width: 0;
    background: hsl(var(--background) / 0.66);
    border-right: 1px solid hsl(var(--border) / 0.8);
    border-bottom: 1px solid hsl(var(--border) / 0.8);
  }

  .launcher-stat:nth-child(2n) {
    border-right: 0;
  }

  .launcher-stat:nth-last-child(-n + 2) {
    border-bottom: 0;
  }

  .launcher-stat dt {
    font-size: 0.64rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    line-height: 1;
    color: hsl(var(--muted-foreground));
    text-transform: uppercase;
  }

  .launcher-stat dd {
    margin: 0;
    font-size: 0.82rem;
    font-weight: 600;
    line-height: 1.25;
    color: hsl(var(--foreground));
    text-transform: capitalize;
    overflow-wrap: anywhere;
  }

  .launcher-section-head {
    display: grid;
    gap: 0.2rem;
  }

  .launcher-control {
    display: grid;
    gap: 0.65rem;
    padding: 0.9rem;
    border: 1px solid hsl(var(--border) / 0.8);
    border-radius: 0.95rem;
    background: hsl(var(--background) / 0.84);
  }

  .launcher-test-notice {
    padding: 0.72rem 0.85rem;
    border: 1px solid hsl(var(--amber-300, 45 93% 47%) / 0.55);
    border-radius: 0.85rem;
    background: hsl(45 100% 96% / 0.85);
    color: hsl(28 80% 28%);
    font-size: 0.75rem;
    line-height: 1.45;
  }

  .launcher-test-groups {
    display: grid;
    gap: 0.65rem;
  }

  .launcher-test-group {
    display: grid;
    gap: 0.55rem;
    padding: 0.72rem;
    border: 1px solid hsl(var(--border) / 0.78);
    border-radius: 0.85rem;
    background: hsl(var(--background) / 0.9);
  }

  .launcher-test-group-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.6rem;
  }

  .launcher-test-action-list {
    display: grid;
    gap: 0.45rem;
  }

  .launcher-test-checkbox-row {
    display: flex;
    align-items: flex-start;
    gap: 0.65rem;
    min-width: 0;
  }

  .launcher-test-action-row {
    padding-top: 0.15rem;
  }

  .launcher-test-group-copy {
    display: grid;
    gap: 0.12rem;
    min-width: 0;
  }

  .launcher-test-group-title {
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.3;
    color: hsl(var(--foreground));
  }

  .launcher-test-group-description {
    font-size: 0.7rem;
    line-height: 1.45;
    color: hsl(var(--muted-foreground));
  }

  .launcher-test-model-select {
    display: grid;
    gap: 0.3rem;
    padding: 0.4rem 0.5rem 0.25rem 0.75rem;
    margin-top: 0.25rem;
    border-top: 1px solid hsl(var(--border) / 0.5);
  }

  .launcher-test-model-label {
    display: block;
  }

  .launcher-test-model-control {
    display: flex;
    align-items: center;
  }

  .launcher-model-dropdown {
    width: 100%;
    padding: 0.35rem 0.5rem;
    border-radius: 8px;
    border: 1px solid hsl(var(--border));
    background: hsl(var(--background));
    color: hsl(var(--foreground));
    font-size: 0.8rem;
    line-height: 1.4;
  }

  .floating-launcher-hint {
    margin: 0;
    font-size: 0.72rem;
    line-height: 1.45;
    color: hsl(var(--muted-foreground));
  }

  @keyframes launcher-panel-in {
    from {
      opacity: 0;
      transform: translateY(-10px) scale(0.98);
    }

    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @media (max-width: 420px) {
    .floating-launcher-trigger-shell {
      grid-template-columns: auto minmax(0, 1fr);
    }

    .floating-launcher-chevron-shell {
      grid-column: 2;
      justify-self: end;
    }

    .floating-launcher-title-row {
      min-width: 0;
    }

    .floating-launcher-panel-title-row {
      flex-wrap: wrap;
      align-items: flex-start;
    }

    .launcher-stats {
      grid-template-columns: 1fr;
    }

    .launcher-stat {
      border-right: 0;
      border-bottom: 1px solid hsl(var(--border) / 0.8);
    }

    .launcher-stat:last-child {
      border-bottom: 0;
    }
  }
</style>
