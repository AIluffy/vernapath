<script lang="ts">
  import { onMount, tick } from "svelte";
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import LanguagesIcon from "@lucide/svelte/icons/languages";
  import { Button } from "~/components/ui/button/index.js";
  import { Switch } from "~/components/ui/switch/index.js";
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
  import { subscribeLanguageStatus } from "~/lib/platform/messaging/content-handlers";
  import {
    requestLanguageSwitch,
    requestOpenDashboard,
    requestOffscreenTask,
    requestProviderModels,
  } from "~/lib/platform/messaging/rpc";
  import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
  import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
  import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
  import {
    getStoredWebLlmCachedModels,
    getStoredWebLlmRuntimeState,
    getStoredWasmNmtRuntimeState,
  } from "~/lib/platform/storage/state";
  import {
    getSettings,
    setDefaultTargetLanguage,
    setExclusiveFallbackProvider,
    setFallbackProviderConfigField,
    setNativeFirst,
    type ExtensionSettings,
  } from "~/lib/platform/storage/settings";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
  import {
    clampFloatingLauncherPosition,
    createFloatingWasmNmtModelLoad,
    createFloatingWebLlmModelLoad,
    createFloatingProviderModelLoadPlan,
    createFloatingProviderSettingsModel,
    createEmptyCapability,
    createNativeChoiceCountLabel,
    getDefaultFloatingLauncherPosition,
    getInitialLanguageStatus,
  } from "./launcher-helpers";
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
  const DEFAULT_VIEWPORT_INSET = 48;
  const DRAG_THRESHOLD = 4;

  let { capability, entries = [], defaultTargetLanguage }: Props = $props();

  function getConfiguredSelection(code?: string): string {
    if (code && COMMON_LANGUAGE_OPTIONS.some((option) => option.code === code)) {
      return code;
    }

    return COMMON_LANGUAGE_OPTIONS[0]?.code ?? "";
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
      status: getInitialLanguageStatus(nextEntries),
    };
  })();

  let isApplying = $state(false);
  let isOpeningDashboard = $state(false);
  let isExpanded = $state(false);
  let currentCapability = $state<SiteLanguageCapability>(initialState.capability);
  let currentEntries = $state<ResolvedLanguageEntry[]>(initialState.entries);
  let selectedLanguage = $state(initialState.selectedLanguage);
  let currentSettings = $state<ExtensionSettings | null>(null);
  let nativeFirstEnabled = $state(true);
  let selectedFallbackProvider = $state<TranslationProviderId>("ollama");
  let settingsSavingKey = $state("");
  let status = $state<LanguageUiStatus>(initialState.status);
  let statusDetail = $state("");
  let ollamaModels = $state<string[]>([]);
  let ollamaModelsLoading = $state(false);
  let lmstudioModels = $state<string[]>([]);
  let lmstudioModelsLoading = $state(false);
  let webllmRuntimeState = $state<StoredWebLlmRuntimeState | null>(null);
  let webllmCachedModels = $state<string[]>([]);
  let webllmActionLoading = $state<"initialize" | "retry" | "">("");
  let wasmNmtRuntimeState = $state<StoredWasmNmtRuntimeState | null>(null);
  let wasmNmtActionLoading = $state<"initialize" | "retry" | "">("");
  let launcherElement = $state<HTMLDivElement | null>(null);
  let launcherX = $state(0);
  let launcherY = $state(0);
  let hasMeasuredPosition = $state(false);
  let dragState = $state<DragState | null>(null);
  let suppressTriggerClick = $state(false);
  let runtimeStateReloadTimer: ReturnType<typeof setTimeout> | null = null;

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
  const choiceCountLabel = $derived(createNativeChoiceCountLabel(currentEntries));
  const launcherInlineStyle = $derived(
    hasMeasuredPosition
      ? `position: fixed; left: ${launcherX}px; top: ${launcherY}px;`
      : undefined,
  );
  const providerSettingsModel = $derived(
    currentSettings
      ? createFloatingProviderSettingsModel(currentSettings, {
          ollamaModelOptions: ollamaModels,
          lmstudioModelOptions: lmstudioModels,
          sourceLanguage: currentCapability.pageLang,
          targetLanguage: selectedLanguage,
        })
      : null,
  );
  const selectedProviderCompatibility = $derived(
    providerSettingsModel?.selectedProviderCompatibility,
  );
  const applySwitchDisabled = $derived(
    !selectedLanguage || isApplying || selectedProviderCompatibility?.compatible === false,
  );
  const webllmModelLoad = $derived(
    currentSettings
      ? createFloatingWebLlmModelLoad(currentSettings, webllmRuntimeState, webllmCachedModels)
      : null,
  );
  const wasmNmtModelLoad = $derived(
    currentSettings
      ? createFloatingWasmNmtModelLoad(currentSettings, wasmNmtRuntimeState, {
          sourceLanguage: currentCapability.pageLang,
          targetLanguage: selectedLanguage,
        })
      : null,
  );

  function applyLanguageState(
    nextCapability: SiteLanguageCapability,
    nextEntries: ResolvedLanguageEntry[],
    nextStatus: LanguageUiStatus = getInitialLanguageStatus(nextEntries),
    nextDetail = "",
  ) {
    currentCapability = nextCapability;
    currentEntries = nextEntries;
    selectedLanguage = getConfiguredSelection(selectedLanguage);
    status = nextStatus;
    statusDetail = nextDetail;
  }

  function syncSettings(settings: ExtensionSettings): void {
    currentSettings = settings;
    selectedLanguage = getConfiguredSelection(settings.defaultTargetLanguage);
    nativeFirstEnabled = settings.nativeFirst;
    const settingsModel = createFloatingProviderSettingsModel(settings);
    selectedFallbackProvider = settingsModel.selectedProviderId;
    const modelLoadPlan = createFloatingProviderModelLoadPlan(selectedFallbackProvider);

    if (modelLoadPlan.clearOllamaModels) {
      ollamaModels = [];
    }

    if (modelLoadPlan.clearLmStudioModels) {
      lmstudioModels = [];
    }

    if (modelLoadPlan.loadOllamaModels) {
      void loadOllamaModels(settings);
    }

    if (modelLoadPlan.loadLmStudioModels) {
      void loadLmStudioModels(settings);
    }
  }

  async function loadOllamaModels(settingsOverride?: ExtensionSettings): Promise<void> {
    if (ollamaModelsLoading) {
      return;
    }

    ollamaModelsLoading = true;
    try {
      const settings = settingsOverride ?? (await getSettings());
      if (createFloatingProviderSettingsModel(settings).selectedProviderId !== "ollama") {
        ollamaModels = [];
        return;
      }
      const result = await requestProviderModels("ollama", settings.ollamaBaseUrl);
      if (selectedFallbackProvider === "ollama") {
        ollamaModels = result.models;
      }
    } catch {
      ollamaModels = [];
    } finally {
      ollamaModelsLoading = false;
    }
  }

  async function loadLmStudioModels(settingsOverride?: ExtensionSettings): Promise<void> {
    if (lmstudioModelsLoading) {
      return;
    }

    lmstudioModelsLoading = true;
    try {
      const settings = settingsOverride ?? (await getSettings());
      if (createFloatingProviderSettingsModel(settings).selectedProviderId !== "lmstudio") {
        lmstudioModels = [];
        return;
      }
      const baseUrl = settings.fallbackTranslation.providerConfigs.lmstudio?.baseUrl;
      const result = await requestProviderModels("lmstudio", baseUrl);
      if (selectedFallbackProvider === "lmstudio") {
        lmstudioModels = result.models;
      }
    } catch {
      lmstudioModels = [];
    } finally {
      lmstudioModelsLoading = false;
    }
  }

  async function loadWebLlmState(): Promise<void> {
    try {
      const [runtimeState, cachedModels] = await Promise.all([
        getStoredWebLlmRuntimeState(),
        getStoredWebLlmCachedModels(),
      ]);
      webllmRuntimeState = runtimeState;
      webllmCachedModels = cachedModels;
    } catch {
      webllmRuntimeState = null;
      webllmCachedModels = [];
    }
  }

  async function loadWasmNmtState(): Promise<void> {
    try {
      wasmNmtRuntimeState = await getStoredWasmNmtRuntimeState();
    } catch {
      wasmNmtRuntimeState = null;
    }
  }

  function scheduleRuntimeStateReload(): void {
    if (runtimeStateReloadTimer) {
      clearTimeout(runtimeStateReloadTimer);
    }

    runtimeStateReloadTimer = setTimeout(() => {
      runtimeStateReloadTimer = null;
      void loadWebLlmState();
      void loadWasmNmtState();
    }, 100);
  }

  async function persistPanelSetting(
    key: string,
    action: () => Promise<ExtensionSettings>,
  ): Promise<void> {
    if (settingsSavingKey) {
      return;
    }

    settingsSavingKey = key;
    try {
      syncSettings(await action());
    } catch (error: unknown) {
      statusDetail =
        error instanceof Error ? error.message : "Unable to save the floating panel setting.";
    } finally {
      settingsSavingKey = "";
    }
  }

  async function handleTargetLanguageSelect(language: string): Promise<void> {
    selectedLanguage = getConfiguredSelection(language);
    await persistPanelSetting("target-language", () => setDefaultTargetLanguage(selectedLanguage));
  }

  async function handleNativeFirstToggle(nextValue: boolean): Promise<void> {
    nativeFirstEnabled = nextValue;
    await persistPanelSetting("native-first", () => setNativeFirst(nextValue));
  }

  async function handleFallbackProviderChange(providerId: TranslationProviderId): Promise<void> {
    selectedFallbackProvider = providerId;
    await persistPanelSetting("fallback-provider", () => setExclusiveFallbackProvider(providerId));

    if (providerId === "webllm") {
      void loadWebLlmState();
    }

    if (providerId === "wasm-nmt") {
      void loadWasmNmtState();
    }
  }

  async function handleFallbackProviderConfigChange(
    fieldKey: string,
    value: string | boolean,
  ): Promise<void> {
    const providerId = selectedFallbackProvider;

    await persistPanelSetting(`${providerId}-${fieldKey}`, () =>
      setFallbackProviderConfigField(providerId, fieldKey, value),
    );

    if (providerId === "webllm" && fieldKey === "model") {
      void loadWebLlmState();
    }

    if (providerId === "lmstudio" && fieldKey === "baseUrl") {
      void loadLmStudioModels();
    }
  }

  async function handleWebLlmModelAction(): Promise<void> {
    if (!webllmModelLoad?.action || webllmActionLoading) {
      return;
    }

    const action = webllmModelLoad.action;
    webllmActionLoading = action;
    try {
      const result = await requestOffscreenTask({
        task: action === "retry" ? "webllm.retry" : "webllm.initialize",
        model: webllmModelLoad.model,
      });
      if ("state" in result) {
        webllmRuntimeState = result.state;
      }
      void loadWebLlmState();
    } catch (error: unknown) {
      statusDetail =
        error instanceof Error ? error.message : "Unable to load the selected WebLLM model.";
    } finally {
      webllmActionLoading = "";
    }
  }

  async function handleWasmNmtModelAction(): Promise<void> {
    if (!wasmNmtModelLoad?.action || wasmNmtActionLoading) {
      return;
    }

    const action = wasmNmtModelLoad.action;
    wasmNmtActionLoading = action;
    try {
      await requestOffscreenTask({
        task: "execution.provider-task",
        providerId: "wasm-nmt",
        providerTask: "provider.initialize",
        providerContext: {
          sourceLanguage: wasmNmtModelLoad.sourceLanguage,
          targetLanguage: wasmNmtModelLoad.targetLanguage,
        },
      });
      void loadWasmNmtState();
    } catch (error: unknown) {
      statusDetail =
        error instanceof Error ? error.message : "Unable to load the selected WASM NMT pair.";
    } finally {
      wasmNmtActionLoading = "";
    }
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
    return clampFloatingLauncherPosition(
      { x: nextX, y: nextY },
      { width, height },
      { width: window.innerWidth, height: window.innerHeight },
      VIEWPORT_MARGIN,
    );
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
    const nextPosition = getDefaultFloatingLauncherPosition(
      { width: rect.width, height: rect.height },
      { width: window.innerWidth, height: window.innerHeight },
      DEFAULT_VIEWPORT_INSET,
    );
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
    void loadWebLlmState();
    void loadWasmNmtState();
    void initializeLauncherPosition();

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName !== "local") {
        return;
      }

      if (STORAGE_KEYS.settings in changes) {
        const nextSettings = changes[STORAGE_KEYS.settings]?.newValue as
          | ExtensionSettings
          | undefined;
        if (nextSettings) {
          syncSettings(nextSettings);
        }
      }

      if (STORAGE_KEYS.state in changes) {
        scheduleRuntimeStateReload();
      }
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
      if (runtimeStateReloadTimer) {
        clearTimeout(runtimeStateReloadTimer);
        runtimeStateReloadTimer = null;
      }
    };
  });

  async function handleApply() {
    if (!selectedLanguage || isApplying) {
      return;
    }

    if (selectedProviderCompatibility?.compatible === false) {
      status = "failed";
      statusDetail = selectedProviderCompatibility.detail;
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
            onSelect={handleTargetLanguageSelect}
          />

          {#if statusDetail}
            <p class="text-[12px] leading-5 text-muted-foreground">
              {statusDetail}
            </p>
          {/if}
        </section>

        <section class="launcher-control" aria-label="Native switch preference">
          <div class="launcher-setting-row">
            <div class="launcher-section-head">
              <p class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Native switch
              </p>
              <p class="text-[12px] leading-5 text-muted-foreground">
                Try the site's own language switch before using fallback translation.
              </p>
            </div>

            <Switch
              checked={nativeFirstEnabled}
              disabled={settingsSavingKey === "native-first"}
              aria-label={nativeFirstEnabled ? "Disable native switch" : "Enable native switch"}
              onclick={() => void handleNativeFirstToggle(!nativeFirstEnabled)}
            />
          </div>
        </section>

        <section class="launcher-control" aria-label="Fallback translation provider">
          <div class="launcher-section-head">
            <label
              class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
              for="floating-provider-select"
            >
              Translation provider
            </label>
            <p class="text-[12px] leading-5 text-muted-foreground">
              Select one fallback engine. The plugin config is updated so only this provider is active.
            </p>
          </div>

          {#if providerSettingsModel}
            <select
              id="floating-provider-select"
              class="launcher-model-dropdown launcher-provider-dropdown"
              value={providerSettingsModel.selectedProviderId}
              disabled={settingsSavingKey === "fallback-provider"}
              onchange={(event) =>
                void handleFallbackProviderChange(
                  (event.currentTarget as HTMLSelectElement).value as TranslationProviderId,
                )}
            >
              {#each providerSettingsModel.providerOptions as provider (provider.value)}
                <option value={provider.value}>{provider.label}</option>
              {/each}
            </select>

            {#if providerSettingsModel.selectedProviderDescription}
              <p class="mt-2 text-[12px] leading-5 text-muted-foreground">
                {providerSettingsModel.selectedProviderDescription}
              </p>
            {/if}

            {#if providerSettingsModel.selectedProviderCompatibility}
              <p
                class={`mt-2 text-[12px] leading-5 ${
                  providerSettingsModel.selectedProviderCompatibility.compatible
                    ? "text-muted-foreground"
                    : "text-destructive"
                }`}
              >
                {providerSettingsModel.selectedProviderCompatibility.detail}
              </p>
            {/if}

            {#if providerSettingsModel.configFields.length > 0}
              <div class="launcher-provider-config-list">
                {#each providerSettingsModel.configFields as field (field.key)}
                  <label class="launcher-provider-config-field" for={`floating-provider-${field.key}`}>
                    <span class="launcher-provider-config-copy">
                      <span class="launcher-provider-config-title">{field.label}</span>
                      <span class="launcher-provider-config-description">{field.description}</span>
                    </span>

                    {#if field.control === "select"}
                      <select
                        id={`floating-provider-${field.key}`}
                        class="launcher-model-dropdown"
                        value={String(field.value ?? "")}
                        disabled={settingsSavingKey === `${providerSettingsModel.selectedProviderId}-${field.key}`}
                        onchange={(event) =>
                          void handleFallbackProviderConfigChange(
                            field.key,
                            (event.currentTarget as HTMLSelectElement).value,
                          )}
                      >
                        {#if !String(field.value ?? "")}
                          <option value="" disabled>{field.placeholder ?? `Select ${field.label}`}</option>
                        {:else if !(field.selectOptions ?? []).some((option) => option.value === String(field.value ?? ""))}
                          <option value={String(field.value ?? "")}>{String(field.value ?? "")}</option>
                        {/if}
                        {#each field.selectOptions ?? [] as option (option.value)}
                          <option value={option.value}>{option.label}</option>
                        {/each}
                      </select>
                    {:else if field.control === "switch"}
                      <Switch
                        checked={Boolean(field.value)}
                        disabled={settingsSavingKey === `${providerSettingsModel.selectedProviderId}-${field.key}`}
                        aria-label={`Toggle ${field.label}`}
                        onclick={() => void handleFallbackProviderConfigChange(field.key, !field.value)}
                      />
                    {:else}
                      <div class="launcher-provider-input-shell">
                        <input
                          id={`floating-provider-${field.key}`}
                          class="launcher-model-dropdown"
                          type={field.type === "url" ? "url" : "text"}
                          value={String(field.value ?? "")}
                          placeholder={field.placeholder}
                          disabled={settingsSavingKey === `${providerSettingsModel.selectedProviderId}-${field.key}`}
                          onchange={(event) =>
                            void handleFallbackProviderConfigChange(
                              field.key,
                              (event.currentTarget as HTMLInputElement).value,
                            )}
                        />
                      </div>
                    {/if}
                  </label>
                {/each}
              </div>
            {/if}

            {#if webllmModelLoad}
              <div class="launcher-webllm-load" data-status={webllmModelLoad.status}>
                <div class="launcher-webllm-load-header">
                  <span class="launcher-webllm-load-title">WebLLM model</span>
                  <span class="launcher-webllm-status-pill">{webllmModelLoad.statusLabel}</span>
                </div>

                <p class="launcher-webllm-model" title={webllmModelLoad.model}>
                  {webllmModelLoad.model}
                </p>

                <p class="launcher-webllm-detail">
                  {webllmModelLoad.detail}
                </p>

                {#if webllmModelLoad.busy}
                  <div class="launcher-webllm-progress">
                    <div
                      class="launcher-webllm-progress-track"
                      aria-label="WebLLM model loading progress"
                      aria-valuemax="100"
                      aria-valuemin="0"
                      aria-valuenow={webllmModelLoad.progressPercent}
                      role="progressbar"
                    >
                      <span
                        class="launcher-webllm-progress-fill"
                        style={`--launcher-webllm-progress: ${webllmModelLoad.progressPercent}%`}
                      ></span>
                    </div>
                    <div class="launcher-webllm-progress-copy">
                      <span>{webllmModelLoad.progressLabel ?? "Loading model"}</span>
                      <span>
                        {webllmModelLoad.progressPercent}%{webllmModelLoad.elapsedLabel
                          ? ` - ${webllmModelLoad.elapsedLabel}`
                          : ""}
                      </span>
                    </div>
                  </div>
                {/if}

                <div class="launcher-webllm-load-footer">
                  <span>{webllmModelLoad.cached ? "Cached locally" : "Download required"}</span>

                  {#if webllmModelLoad.action}
                    <Button
                      type="button"
                      variant="outline"
                      class="launcher-webllm-load-button h-8 rounded-[10px] px-3 text-[0.74rem]"
                      disabled={Boolean(webllmActionLoading)}
                      onclick={handleWebLlmModelAction}
                    >
                      {webllmActionLoading
                        ? webllmActionLoading === "retry"
                          ? "Retrying..."
                          : "Loading..."
                        : webllmModelLoad.actionLabel}
                    </Button>
                  {/if}
                </div>
              </div>
            {/if}

            {#if wasmNmtModelLoad}
              <div class="launcher-webllm-load" data-status={wasmNmtModelLoad.status}>
                <div class="launcher-webllm-load-header">
                  <span class="launcher-webllm-load-title">WASM NMT pair</span>
                  <span class="launcher-webllm-status-pill">{wasmNmtModelLoad.statusLabel}</span>
                </div>

                <p class="launcher-webllm-model" title={wasmNmtModelLoad.pairLabel}>
                  {wasmNmtModelLoad.pairLabel}
                </p>

                <p class="launcher-webllm-detail">
                  {wasmNmtModelLoad.detail}
                </p>

                {#if wasmNmtModelLoad.busy}
                  <div class="launcher-webllm-progress">
                    <div
                      class="launcher-webllm-progress-track"
                      aria-label="WASM NMT language pair loading progress"
                      aria-valuemax="100"
                      aria-valuemin="0"
                      aria-valuenow={wasmNmtModelLoad.progressPercent}
                      role="progressbar"
                    >
                      <span
                        class="launcher-webllm-progress-fill"
                        style={`--launcher-webllm-progress: ${wasmNmtModelLoad.progressPercent}%`}
                      ></span>
                    </div>
                    <div class="launcher-webllm-progress-copy">
                      <span>{wasmNmtModelLoad.progressLabel ?? "Loading language pair"}</span>
                      <span>{wasmNmtModelLoad.progressPercent}%</span>
                    </div>
                  </div>
                {/if}

                <div class="launcher-webllm-load-footer">
                  <span>{wasmNmtModelLoad.cached ? "Cached locally" : "Download required"}</span>

                  {#if wasmNmtModelLoad.action}
                    <Button
                      type="button"
                      variant="outline"
                      class="launcher-webllm-load-button h-8 rounded-[10px] px-3 text-[0.74rem]"
                      disabled={Boolean(wasmNmtActionLoading)}
                      onclick={handleWasmNmtModelAction}
                    >
                      {wasmNmtActionLoading
                        ? wasmNmtActionLoading === "retry"
                          ? "Retrying..."
                          : "Loading..."
                        : wasmNmtModelLoad.actionLabel}
                    </Button>
                  {/if}
                </div>
              </div>
            {/if}
          {:else}
            <p class="text-[12px] leading-5 text-muted-foreground">
              Loading provider configuration...
            </p>
          {/if}
        </section>

      </CardContent>

      <CardFooter class="grid gap-[0.6rem] border-t border-border/78 bg-transparent pt-[0.9rem]">
        <div class="grid w-full gap-2">
          <Button
            class="h-10 w-full rounded-[14px] font-semibold shadow-[0_12px_20px_-16px_hsl(var(--primary)/0.9)]"
            type="button"
            onclick={handleApply}
            disabled={applySwitchDisabled}
          >
            {isApplying ? "Switching..." : "Apply Switch"}
          </Button>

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

  .launcher-setting-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.85rem;
  }

  .launcher-provider-dropdown {
    min-height: 2.5rem;
  }

  .launcher-provider-config-list {
    display: grid;
    gap: 0.55rem;
    padding-top: 0.1rem;
  }

  .launcher-provider-config-field {
    display: grid;
    gap: 0.4rem;
    min-width: 0;
  }

  .launcher-provider-config-copy {
    display: grid;
    gap: 0.1rem;
    min-width: 0;
  }

  .launcher-provider-input-shell {
    min-width: 0;
  }

  .launcher-provider-config-title {
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.3;
    color: hsl(var(--foreground));
  }

  .launcher-provider-config-description {
    font-size: 0.7rem;
    line-height: 1.45;
    color: hsl(var(--muted-foreground));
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

  .launcher-webllm-load {
    display: grid;
    gap: 0.5rem;
    min-width: 0;
    padding: 0.68rem;
    border: 1px solid hsl(var(--border) / 0.82);
    border-radius: 0.72rem;
    background: hsl(var(--muted) / 0.18);
  }

  .launcher-webllm-load-header,
  .launcher-webllm-load-footer,
  .launcher-webllm-progress-copy {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.55rem;
    min-width: 0;
  }

  .launcher-webllm-load-title {
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1.2;
    color: hsl(var(--foreground));
  }

  .launcher-webllm-status-pill {
    display: inline-flex;
    align-items: center;
    max-width: 9rem;
    min-height: 1.35rem;
    padding: 0.15rem 0.42rem;
    border-radius: 999px;
    border: 1px solid hsl(var(--border) / 0.8);
    background: hsl(var(--background) / 0.78);
    color: hsl(var(--muted-foreground));
    font-size: 0.64rem;
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
  }

  .launcher-webllm-load[data-status="ready"] .launcher-webllm-status-pill {
    border-color: hsl(var(--primary) / 0.35);
    color: hsl(var(--primary));
  }

  .launcher-webllm-load[data-status="error"] .launcher-webllm-status-pill,
  .launcher-webllm-load[data-status="unsupported"] .launcher-webllm-status-pill {
    border-color: hsl(var(--destructive) / 0.35);
    color: hsl(var(--destructive));
  }

  .launcher-webllm-load[data-status="initializing"] .launcher-webllm-status-pill,
  .launcher-webllm-load[data-status="warming-up"] .launcher-webllm-status-pill {
    border-color: hsl(var(--primary) / 0.28);
    color: hsl(var(--foreground));
  }

  .launcher-webllm-model,
  .launcher-webllm-detail {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .launcher-webllm-model {
    font-size: 0.73rem;
    font-weight: 650;
    line-height: 1.35;
    color: hsl(var(--foreground));
  }

  .launcher-webllm-detail {
    font-size: 0.68rem;
    line-height: 1.45;
    color: hsl(var(--muted-foreground));
  }

  .launcher-webllm-progress {
    display: grid;
    gap: 0.35rem;
    min-width: 0;
  }

  .launcher-webllm-progress-track {
    width: 100%;
    height: 0.42rem;
    overflow: hidden;
    border-radius: 999px;
    background: hsl(var(--border) / 0.7);
  }

  .launcher-webllm-progress-fill {
    display: block;
    width: var(--launcher-webllm-progress, 0%);
    height: 100%;
    border-radius: inherit;
    background: hsl(var(--primary));
    transition: width 180ms ease;
  }

  .launcher-webllm-progress-copy,
  .launcher-webllm-load-footer {
    font-size: 0.66rem;
    font-weight: 600;
    line-height: 1.35;
    color: hsl(var(--muted-foreground));
  }

  :global(.launcher-webllm-load-button) {
    flex: 0 0 auto;
    background: hsl(var(--background));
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
