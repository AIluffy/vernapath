import { tick } from "svelte";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import { setDefaultTargetLanguage, setNativeFirst } from "~/lib/domains/settings/store";
import {
  setExclusiveFallbackProvider,
  setFallbackProviderConfigField,
} from "~/lib/domains/translation/settings-store";
import {
  getAppSettingsSnapshot,
  type AppSettingsSnapshot,
} from "~/lib/support/app-settings-snapshot";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import { createFloatingProviderSettingsModel } from "./launcher-helpers";
import { createFloatingLauncherLanguageController } from "./floating-launcher-language.svelte";
import { createFloatingLauncherPositionController } from "./floating-launcher-position.svelte";
import { createFloatingLauncherRuntimeController } from "./floating-launcher-runtime.svelte";

interface FloatingLauncherControllerInput {
  capability: SiteLanguageCapability;
  entries: ResolvedLanguageEntry[];
  defaultTargetLanguage?: string;
}

export function createFloatingLauncherController(getInput: () => FloatingLauncherControllerInput) {
  const input = getInput();
  let isExpanded = $state(false);
  let currentSettings = $state<AppSettingsSnapshot | null>(null);
  let nativeFirstEnabled = $state(true);
  let selectedFallbackProvider = $state<TranslationProviderId>("ollama");
  let settingsSavingKey = $state("");

  const languageController = createFloatingLauncherLanguageController({
    capability: input.capability,
    entries: input.entries,
    defaultTargetLanguage: input.defaultTargetLanguage,
  });

  const positionController = createFloatingLauncherPositionController({
    getExpanded: () => isExpanded,
    closeExpanded: () => {
      isExpanded = false;
    },
  });
  const runtimeController = createFloatingLauncherRuntimeController({
    getCurrentSettings: () => currentSettings,
    getCurrentCapability: () => languageController.currentCapability,
    getSelectedLanguage: () => languageController.selectedLanguage,
    getSelectedFallbackProvider: () => selectedFallbackProvider,
    setStatusDetail: (detail) => {
      languageController.setStatusDetail(detail);
    },
    onSettingsChanged: syncSettings,
  });

  const providerSettingsModel = $derived(runtimeController.providerSettingsModel);
  const selectedProviderCompatibility = $derived(runtimeController.selectedProviderCompatibility);
  const applySwitchDisabled = $derived(
    !languageController.selectedLanguage ||
      languageController.isApplying ||
      selectedProviderCompatibility?.compatible === false,
  );

  function syncSettings(settings: AppSettingsSnapshot): void {
    currentSettings = settings;
    languageController.syncDefaultTargetLanguage(settings.defaultTargetLanguage);
    nativeFirstEnabled = settings.nativeFirst;
    const settingsModel = createFloatingProviderSettingsModel(settings);
    selectedFallbackProvider = settingsModel.selectedProviderId;
    runtimeController.syncProviderModelSources(settings);
    void runtimeController.maybeAutoLoadWasmNmtModel();
  }

  async function persistPanelSetting(key: string, action: () => Promise<unknown>): Promise<void> {
    if (settingsSavingKey) {
      return;
    }

    settingsSavingKey = key;
    try {
      await action();
      syncSettings(await getAppSettingsSnapshot());
    } catch (error: unknown) {
      languageController.setStatusDetail(
        error instanceof Error ? error.message : "Unable to save the floating panel setting.",
      );
    } finally {
      settingsSavingKey = "";
    }
  }

  async function handleTargetLanguageSelect(language: string): Promise<void> {
    languageController.selectedLanguage = language;
    await persistPanelSetting("target-language", () =>
      setDefaultTargetLanguage(languageController.selectedLanguage),
    );

    if (selectedFallbackProvider === "wasm-nmt") {
      void runtimeController.maybeAutoLoadWasmNmtModel();
    }
  }

  async function handleNativeFirstToggle(nextValue: boolean): Promise<void> {
    nativeFirstEnabled = nextValue;
    await persistPanelSetting("native-first", () => setNativeFirst(nextValue));
  }

  async function handleFallbackProviderChange(providerId: TranslationProviderId): Promise<void> {
    selectedFallbackProvider = providerId;
    await persistPanelSetting("fallback-provider", () => setExclusiveFallbackProvider(providerId));

    if (providerId === "webllm") {
      void runtimeController.loadWebLlmState();
    }

    if (providerId === "wasm-nmt") {
      void runtimeController.maybeAutoLoadWasmNmtModel();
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
      void runtimeController.loadWebLlmState();
    }

    if (providerId === "lmstudio" && fieldKey === "baseUrl") {
      void runtimeController.loadLmStudioModels();
    }

    if (providerId === "wasm-nmt" && (fieldKey === "loadPolicy" || fieldKey === "registryUrl")) {
      void runtimeController.maybeAutoLoadWasmNmtModel();
    }
  }

  async function setExpanded(nextExpanded: boolean) {
    isExpanded = nextExpanded;
    await tick();
    positionController.syncLauncherPositionToViewport();
  }

  function handleTriggerToggle() {
    if (positionController.consumeTriggerClickSuppression()) {
      return;
    }

    void setExpanded(!isExpanded);
  }

  async function handleApply() {
    await languageController.handleApply(selectedProviderCompatibility, setExpanded);
  }

  async function handleOpenDashboard() {
    await languageController.handleOpenDashboard(setExpanded);
  }

  function mount() {
    const languageCleanup = languageController.mount();
    const positionCleanup = positionController.mount();
    const runtimeCleanup = runtimeController.mount();
    void getAppSettingsSnapshot().then(syncSettings);

    return () => {
      languageCleanup();
      positionCleanup();
      runtimeCleanup();
    };
  }

  return {
    get activeLanguage() {
      return languageController.activeLanguage;
    },
    get applySwitchDisabled() {
      return applySwitchDisabled;
    },
    get capabilitySourceLabel() {
      return languageController.capabilitySourceLabel;
    },
    get choiceCountLabel() {
      return languageController.choiceCountLabel;
    },
    get confidenceScore() {
      return languageController.confidenceScore;
    },
    get dragState() {
      return positionController.dragState;
    },
    get isApplying() {
      return languageController.isApplying;
    },
    get isExpanded() {
      return isExpanded;
    },
    get isOpeningDashboard() {
      return languageController.isOpeningDashboard;
    },
    get launcherElement() {
      return positionController.launcherElement;
    },
    set launcherElement(nextElement: HTMLDivElement | null) {
      positionController.launcherElement = nextElement;
    },
    get launcherInlineStyle() {
      return positionController.launcherInlineStyle;
    },
    get nativeFirstEnabled() {
      return nativeFirstEnabled;
    },
    get providerSettingsModel() {
      return providerSettingsModel;
    },
    get selectedLanguage() {
      return languageController.selectedLanguage;
    },
    set selectedLanguage(nextLanguage: string) {
      languageController.selectedLanguage = nextLanguage;
    },
    get settingsSavingKey() {
      return settingsSavingKey;
    },
    get status() {
      return languageController.status;
    },
    get statusDetail() {
      return languageController.statusDetail;
    },
    get switchModeLabel() {
      return languageController.switchModeLabel;
    },
    get wasmNmtActionLoading() {
      return runtimeController.wasmNmtActionLoading;
    },
    get wasmNmtModelLoad() {
      return runtimeController.wasmNmtModelLoad;
    },
    get webllmActionLoading() {
      return runtimeController.webllmActionLoading;
    },
    get webllmModelLoad() {
      return runtimeController.webllmModelLoad;
    },
    handleApply,
    handleFallbackProviderChange,
    handleFallbackProviderConfigChange,
    handleNativeFirstToggle,
    handleOpenDashboard,
    handleTargetLanguageSelect,
    handleTriggerToggle,
    handleWasmNmtModelAction: runtimeController.handleWasmNmtModelAction,
    handleWebLlmModelAction: runtimeController.handleWebLlmModelAction,
    mount,
    setExpanded,
    startDrag: positionController.startDrag,
  };
}

export type FloatingLauncherController = ReturnType<typeof createFloatingLauncherController>;
