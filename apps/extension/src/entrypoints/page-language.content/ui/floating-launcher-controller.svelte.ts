import { tick } from "svelte";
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
  createEmptyCapability,
  createFloatingProviderModelLoadPlan,
  createFloatingProviderSettingsModel,
  createFloatingWasmNmtModelLoad,
  createFloatingWebLlmModelLoad,
  createNativeChoiceCountLabel,
  getDefaultFloatingLauncherPosition,
  getInitialLanguageStatus,
} from "./launcher-helpers";

interface FloatingLauncherControllerInput {
  capability: SiteLanguageCapability;
  entries: ResolvedLanguageEntry[];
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

export function createFloatingLauncherController(getInput: () => FloatingLauncherControllerInput) {
  const input = getInput();
  const initialEntries = [...input.entries];
  let isApplying = $state(false);
  let isOpeningDashboard = $state(false);
  let isExpanded = $state(false);
  let currentCapability = $state<SiteLanguageCapability>(
    input.capability ?? createEmptyCapability(),
  );
  let currentEntries = $state<ResolvedLanguageEntry[]>(initialEntries);
  let selectedLanguage = $state(getConfiguredSelection(input.defaultTargetLanguage));
  let currentSettings = $state<ExtensionSettings | null>(null);
  let nativeFirstEnabled = $state(true);
  let selectedFallbackProvider = $state<TranslationProviderId>("ollama");
  let settingsSavingKey = $state("");
  let status = $state<LanguageUiStatus>(getInitialLanguageStatus(initialEntries));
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
    currentEntries.find((entry) => entry.active)?.label ?? currentCapability.pageLang ?? "unknown",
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
    hasMeasuredPosition ? `position: fixed; left: ${launcherX}px; top: ${launcherY}px;` : undefined,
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

  function handleTriggerToggle() {
    if (suppressTriggerClick) {
      suppressTriggerClick = false;
      return;
    }

    void setExpanded(!isExpanded);
  }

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

  function mount() {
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
  }

  return {
    get activeLanguage() {
      return activeLanguage;
    },
    get applySwitchDisabled() {
      return applySwitchDisabled;
    },
    get capabilitySourceLabel() {
      return capabilitySourceLabel;
    },
    get choiceCountLabel() {
      return choiceCountLabel;
    },
    get confidenceScore() {
      return confidenceScore;
    },
    get dragState() {
      return dragState;
    },
    get isApplying() {
      return isApplying;
    },
    get isExpanded() {
      return isExpanded;
    },
    get isOpeningDashboard() {
      return isOpeningDashboard;
    },
    get launcherElement() {
      return launcherElement;
    },
    set launcherElement(nextElement: HTMLDivElement | null) {
      launcherElement = nextElement;
    },
    get launcherInlineStyle() {
      return launcherInlineStyle;
    },
    get nativeFirstEnabled() {
      return nativeFirstEnabled;
    },
    get providerSettingsModel() {
      return providerSettingsModel;
    },
    get selectedLanguage() {
      return selectedLanguage;
    },
    set selectedLanguage(nextLanguage: string) {
      selectedLanguage = nextLanguage;
    },
    get settingsSavingKey() {
      return settingsSavingKey;
    },
    get status() {
      return status;
    },
    get statusDetail() {
      return statusDetail;
    },
    get switchModeLabel() {
      return switchModeLabel;
    },
    get wasmNmtActionLoading() {
      return wasmNmtActionLoading;
    },
    get wasmNmtModelLoad() {
      return wasmNmtModelLoad;
    },
    get webllmActionLoading() {
      return webllmActionLoading;
    },
    get webllmModelLoad() {
      return webllmModelLoad;
    },
    handleApply,
    handleFallbackProviderChange,
    handleFallbackProviderConfigChange,
    handleNativeFirstToggle,
    handleOpenDashboard,
    handleTargetLanguageSelect,
    handleTriggerToggle,
    handleWasmNmtModelAction,
    handleWebLlmModelAction,
    mount,
    setExpanded,
    startDrag,
  };
}

export type FloatingLauncherController = ReturnType<typeof createFloatingLauncherController>;
