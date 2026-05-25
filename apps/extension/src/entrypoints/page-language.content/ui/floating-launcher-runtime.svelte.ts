import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import { requestOffscreenTask, requestProviderModels } from "~/lib/platform/messaging/rpc";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import {
  getStoredWebLlmCachedModels,
  getStoredWebLlmRuntimeState,
  getStoredWasmNmtRuntimeState,
} from "~/lib/platform/storage/state";
import {
  getAppSettingsSnapshot,
  type AppSettingsSnapshot,
} from "~/lib/support/app-settings-snapshot";
import {
  createFloatingProviderModelLoadPlan,
  createFloatingProviderSettingsModel,
  createFloatingWasmNmtModelLoad,
  createFloatingWebLlmModelLoad,
  shouldAutoLoadFloatingWasmNmtModel,
} from "./launcher-helpers";

interface FloatingLauncherRuntimeOptions {
  getCurrentSettings: () => AppSettingsSnapshot | null;
  getCurrentCapability: () => SiteLanguageCapability;
  getSelectedLanguage: () => string;
  getSelectedFallbackProvider: () => TranslationProviderId;
  setStatusDetail: (detail: string) => void;
  onSettingsChanged: (settings: AppSettingsSnapshot) => void;
}

export function createFloatingLauncherRuntimeController(options: FloatingLauncherRuntimeOptions) {
  let ollamaModels = $state<string[]>([]);
  let ollamaModelsLoading = $state(false);
  let lmstudioModels = $state<string[]>([]);
  let lmstudioModelsLoading = $state(false);
  let webllmRuntimeState = $state<StoredWebLlmRuntimeState | null>(null);
  let webllmCachedModels = $state<string[]>([]);
  let webllmActionLoading = $state<"initialize" | "retry" | "">("");
  let wasmNmtRuntimeState = $state<StoredWasmNmtRuntimeState | null>(null);
  let wasmNmtActionLoading = $state<"initialize" | "retry" | "">("");
  let runtimeStateReloadTimer: ReturnType<typeof setTimeout> | null = null;

  const providerSettingsModel = $derived.by(() => {
    const currentSettings = options.getCurrentSettings();
    return currentSettings
      ? createFloatingProviderSettingsModel(currentSettings, {
          ollamaModelOptions: ollamaModels,
          lmstudioModelOptions: lmstudioModels,
          sourceLanguage: options.getCurrentCapability().pageLang,
          targetLanguage: options.getSelectedLanguage(),
        })
      : null;
  });
  const selectedProviderCompatibility = $derived(
    providerSettingsModel?.selectedProviderCompatibility,
  );
  const webllmModelLoad = $derived.by(() => {
    const currentSettings = options.getCurrentSettings();
    return currentSettings
      ? createFloatingWebLlmModelLoad(currentSettings, webllmRuntimeState, webllmCachedModels)
      : null;
  });
  function createCurrentWasmNmtModelLoad(
    runtimeState: StoredWasmNmtRuntimeState | null = wasmNmtRuntimeState,
  ) {
    const currentSettings = options.getCurrentSettings();
    return currentSettings
      ? createFloatingWasmNmtModelLoad(currentSettings, runtimeState, {
          sourceLanguage: options.getCurrentCapability().pageLang,
          targetLanguage: options.getSelectedLanguage(),
        })
      : null;
  }

  const wasmNmtModelLoad = $derived.by(() => {
    return createCurrentWasmNmtModelLoad();
  });

  async function loadOllamaModels(settingsOverride?: AppSettingsSnapshot): Promise<void> {
    if (ollamaModelsLoading) {
      return;
    }

    ollamaModelsLoading = true;
    try {
      const settings = settingsOverride ?? (await getAppSettingsSnapshot());
      if (createFloatingProviderSettingsModel(settings).selectedProviderId !== "ollama") {
        ollamaModels = [];
        return;
      }
      const result = await requestProviderModels("ollama", settings.ollamaBaseUrl);
      if (options.getSelectedFallbackProvider() === "ollama") {
        ollamaModels = result.models;
      }
    } catch (error: unknown) {
      reportSuppressedError("floating-launcher-runtime", "Failed to load Ollama models.", error);
      ollamaModels = [];
    } finally {
      ollamaModelsLoading = false;
    }
  }

  async function loadLmStudioModels(settingsOverride?: AppSettingsSnapshot): Promise<void> {
    if (lmstudioModelsLoading) {
      return;
    }

    lmstudioModelsLoading = true;
    try {
      const settings = settingsOverride ?? (await getAppSettingsSnapshot());
      if (createFloatingProviderSettingsModel(settings).selectedProviderId !== "lmstudio") {
        lmstudioModels = [];
        return;
      }
      const baseUrl = settings.fallbackTranslation.providerConfigs.lmstudio?.baseUrl;
      const result = await requestProviderModels("lmstudio", baseUrl);
      if (options.getSelectedFallbackProvider() === "lmstudio") {
        lmstudioModels = result.models;
      }
    } catch (error: unknown) {
      reportSuppressedError("floating-launcher-runtime", "Failed to load LM Studio models.", error);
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
    } catch (error: unknown) {
      reportSuppressedError("floating-launcher-runtime", "Failed to load WebLLM state.", error);
      webllmRuntimeState = null;
      webllmCachedModels = [];
    }
  }

  async function loadWasmNmtState(): Promise<StoredWasmNmtRuntimeState | null> {
    try {
      const runtimeState = await getStoredWasmNmtRuntimeState();
      wasmNmtRuntimeState = runtimeState;
      return runtimeState;
    } catch (error: unknown) {
      reportSuppressedError("floating-launcher-runtime", "Failed to load WASM NMT state.", error);
      wasmNmtRuntimeState = null;
      return null;
    }
  }

  function syncProviderModelSources(settings: AppSettingsSnapshot): void {
    const settingsModel = createFloatingProviderSettingsModel(settings);
    const modelLoadPlan = createFloatingProviderModelLoadPlan(settingsModel.selectedProviderId);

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
      options.setStatusDetail(
        error instanceof Error ? error.message : "Unable to load the selected WebLLM model.",
      );
    } finally {
      webllmActionLoading = "";
    }
  }

  async function runWasmNmtModelAction(
    modelLoad: NonNullable<typeof wasmNmtModelLoad>,
  ): Promise<void> {
    if (!modelLoad.action || wasmNmtActionLoading) {
      return;
    }

    const action = modelLoad.action;
    wasmNmtActionLoading = action;
    try {
      await requestOffscreenTask({
        task: "execution.provider-task",
        providerId: "wasm-nmt",
        providerTask: "provider.initialize",
        providerContext: {
          sourceLanguage: modelLoad.sourceLanguage,
          targetLanguage: modelLoad.targetLanguage,
        },
      });
      void loadWasmNmtState();
    } catch (error: unknown) {
      options.setStatusDetail(
        error instanceof Error ? error.message : "Unable to load the selected WASM NMT pair.",
      );
    } finally {
      wasmNmtActionLoading = "";
    }
  }

  async function handleWasmNmtModelAction(): Promise<void> {
    const modelLoad = wasmNmtModelLoad;
    if (!modelLoad) {
      return;
    }

    await runWasmNmtModelAction(modelLoad);
  }

  async function maybeAutoLoadWasmNmtModel(): Promise<void> {
    const runtimeState = await loadWasmNmtState();
    const modelLoad = createCurrentWasmNmtModelLoad(runtimeState);
    const currentSettings = options.getCurrentSettings();
    if (
      !modelLoad ||
      !currentSettings ||
      !shouldAutoLoadFloatingWasmNmtModel(currentSettings, modelLoad)
    ) {
      return;
    }

    await runWasmNmtModelAction(modelLoad);
  }

  function mount() {
    void loadWebLlmState();
    void loadWasmNmtState();

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName !== "local") {
        return;
      }

      if (STORAGE_KEYS.settings in changes) {
        if (changes[STORAGE_KEYS.settings]?.newValue) {
          void getAppSettingsSnapshot().then(options.onSettingsChanged);
        }
      }

      if (STORAGE_KEYS.state in changes) {
        scheduleRuntimeStateReload();
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      browser.storage.onChanged.removeListener(handleStorageChange);
      if (runtimeStateReloadTimer) {
        clearTimeout(runtimeStateReloadTimer);
        runtimeStateReloadTimer = null;
      }
    };
  }

  return {
    get providerSettingsModel() {
      return providerSettingsModel;
    },
    get selectedProviderCompatibility() {
      return selectedProviderCompatibility;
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
    handleWasmNmtModelAction,
    handleWebLlmModelAction,
    loadLmStudioModels,
    loadWasmNmtState,
    loadWebLlmState,
    maybeAutoLoadWasmNmtModel,
    mount,
    syncProviderModelSources,
  };
}

export type FloatingLauncherRuntimeController = ReturnType<
  typeof createFloatingLauncherRuntimeController
>;
