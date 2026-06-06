import { getActiveTab } from "~/lib/platform/browser/tabs";
import { requestOffscreenTask } from "~/lib/platform/messaging/rpc";
import {
  clearRuntimeModeOverride,
  resetRuntimeModeState,
  setRuntimeMode,
  type RuntimeMode,
} from "~/lib/platform/runtime/mode-manager";
import {
  resetAllSettings,
  resetCaches,
  resetCapabilityCache,
  resetProviderStates,
  resetRecipeCacheOnly,
  resetTranslationCacheOnly,
} from "~/lib/platform/runtime/reset-manager";
import {
  setAllowRecipeAutoPromote,
  setCacheEnabled,
  setDebug,
  setDefaultTargetLanguage,
  setDiagnosticsEnabled,
  setLlmRecipeAssistEnabled,
  setMaxCacheEntries,
  setMaxRecentLogs,
  setMinConfidenceForSkippingLlm,
  setNativeFirst,
  setPerformanceTracingEnabled,
  setRecipeCacheEnabled,
  setRecipeCacheTtlHours,
  setStartupMode,
  setTranslationCacheEnabled,
  type StartupMode,
} from "~/lib/domains/settings/store";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
  setFallbackProviderConfigField,
  setProviderBaseUrl,
  setProviderEnabled,
  setProviderModel,
  setSelectedFallbackProvider,
} from "~/lib/domains/translation/settings-store";
import { DEFAULT_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import { setLightweightMode } from "~/lib/platform/storage/state";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import type { TranslationProviderContext } from "~/lib/domains/translation-runtime/index.js";
import { retryWebLlmOffscreenRuntime } from "~/lib/support/observability/webllm-actions";
import { getRuntimeSummary, pickSummary, type RuntimeSummary } from "./runtime-summary";

type WebLlmRuntimeModule = typeof import("~/lib/domains/ai/runtime/webllm-runtime");
type WasmNmtRuntimeModule = typeof import("~/lib/domains/translation/providers/wasm-nmt-runtime");

let webLlmRuntimeModulePromise: Promise<WebLlmRuntimeModule> | undefined;
let wasmNmtRuntimeModulePromise: Promise<WasmNmtRuntimeModule> | undefined;

function loadWebLlmRuntime(): Promise<WebLlmRuntimeModule> {
  webLlmRuntimeModulePromise ??= import("~/lib/domains/ai/runtime/webllm-runtime").catch(
    (error: unknown) => {
      webLlmRuntimeModulePromise = undefined;
      throw error;
    },
  );

  return webLlmRuntimeModulePromise;
}

function loadWasmNmtRuntime(): Promise<WasmNmtRuntimeModule> {
  wasmNmtRuntimeModulePromise ??=
    import("~/lib/domains/translation/providers/wasm-nmt-runtime").catch((error: unknown) => {
      wasmNmtRuntimeModulePromise = undefined;
      throw error;
    });

  return wasmNmtRuntimeModulePromise;
}

async function clearWasmNmtRuntimeCaches(): Promise<void> {
  const { clearRuntimeCaches } = await loadWasmNmtRuntime();
  await clearRuntimeCaches();
}

async function refreshRuntimeSummaryAfter(action: () => Promise<void>): Promise<RuntimeSummary> {
  await action();
  return getRuntimeSummary();
}

async function refreshRuntimeSummaryAfterProviderTask(
  task: "provider.get-status" | "provider.initialize" | "provider.warmup",
  providerId: TranslationProviderId,
  providerContext?: Partial<TranslationProviderContext>,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await requestOffscreenTask({
      task: "execution.provider-task",
      providerId,
      providerTask: task,
      providerContext,
    });
  });
}

async function getCurrentLanguagePairProviderContext(): Promise<
  Pick<TranslationProviderContext, "sourceLanguage" | "targetLanguage">
> {
  const summary = await pickSummary("currentLanguagePair");
  return {
    sourceLanguage: summary.currentLanguagePair.source,
    targetLanguage: summary.currentLanguagePair.target,
  };
}

export async function connectWebLlm(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setSelectedFallbackProvider("webllm");
    await requestOffscreenTask({
      task: "execution.provider-task",
      providerId: "webllm",
      providerTask: "provider.get-status",
      providerContext: {
        enabled: true,
      },
    });
  });
}

export async function connectWasmNmt(): Promise<RuntimeSummary> {
  const providerContext = await getCurrentLanguagePairProviderContext();
  return refreshRuntimeSummaryAfter(async () => {
    await setSelectedFallbackProvider("wasm-nmt");
    await requestOffscreenTask({
      task: "execution.provider-task",
      providerId: "wasm-nmt",
      providerTask: "provider.get-status",
      providerContext: {
        enabled: true,
        ...providerContext,
      },
    });
  });
}

export async function saveDefaultTargetLanguage(code: string): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setDefaultTargetLanguage(code);
  });
}

export async function saveNativeFirst(nativeFirst: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setNativeFirst(nativeFirst);
  });
}

export async function saveDebug(debug: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setDebug(debug);
  });
}

export async function saveLightweightMode(lightweightMode: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setLightweightMode(lightweightMode);
  });
}

export async function saveSelectedFallbackProvider(
  selectedFallbackProviderId: TranslationProviderId,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setSelectedFallbackProvider(selectedFallbackProviderId);
  });
}

export async function saveOllamaBaseUrl(ollamaBaseUrl: string): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setProviderBaseUrl("ollama", ollamaBaseUrl);
  });
}

export async function saveRecipeCacheEnabled(recipeCacheEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setRecipeCacheEnabled(recipeCacheEnabled);
  });
}

export async function saveRecipeCacheTtlHours(
  recipeCacheTtlHours: number,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setRecipeCacheTtlHours(recipeCacheTtlHours);
  });
}

export async function saveLlmRecipeAssistEnabled(
  llmRecipeAssistEnabled: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setLlmRecipeAssistEnabled(llmRecipeAssistEnabled);
  });
}

export async function saveMinConfidenceForSkippingLlm(
  minConfidenceForSkippingLlm: number,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setMinConfidenceForSkippingLlm(minConfidenceForSkippingLlm);
  });
}

export async function saveAllowRecipeAutoPromote(
  allowRecipeAutoPromote: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setAllowRecipeAutoPromote(allowRecipeAutoPromote);
  });
}

export async function saveWasmNmtEnabled(wasmNmtEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setProviderEnabled("wasm-nmt", wasmNmtEnabled);
  });
}

export async function saveWasmNmtAutoInitialize(
  wasmNmtAutoInitialize: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setFallbackProviderConfigField(
      "wasm-nmt",
      "loadPolicy",
      wasmNmtAutoInitialize ? "eager" : "on-select",
    );
  });
}

export async function saveWebllmEnabled(webllmEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setProviderEnabled("webllm", webllmEnabled);
  });
}

export async function saveWebllmAutoWarmup(webllmAutoWarmup: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setFallbackProviderConfigField(
      "webllm",
      "loadPolicy",
      webllmAutoWarmup ? "eager" : "manual",
    );
  });
}

export async function savePreferredWebllmModel(
  preferredWebllmModel: string,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setProviderModel("webllm", preferredWebllmModel);
  });
}

export async function switchPreferredWebllmModel(
  preferredWebllmModel: string,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    const settings = await getTranslationSettings();
    const webllmConfig = getProviderSettingsEntry(settings, "webllm");
    const { ensureWebLlmInitialized, unloadWebLlmRuntime } = await loadWebLlmRuntime();
    await unloadWebLlmRuntime(webllmConfig.model ?? DEFAULT_WEBLLM_MODEL);
    await setProviderModel("webllm", preferredWebllmModel);

    if (webllmConfig.enabled === false) {
      return;
    }

    if (webllmConfig.loadPolicy === "eager") {
      await ensureWebLlmInitialized(preferredWebllmModel);
      return;
    }

    await unloadWebLlmRuntime(preferredWebllmModel);
  });
}

export async function saveStartupMode(startupMode: StartupMode): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setStartupMode(startupMode);
    await clearRuntimeModeOverride();
  });
}

export async function saveDiagnosticsEnabled(diagnosticsEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setDiagnosticsEnabled(diagnosticsEnabled);
  });
}

export async function savePerformanceTracingEnabled(
  performanceTracingEnabled: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setPerformanceTracingEnabled(performanceTracingEnabled);
  });
}

export async function saveCacheEnabled(cacheEnabled: boolean): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setCacheEnabled(cacheEnabled);
  });
}

export async function saveTranslationCacheEnabled(
  translationCacheEnabled: boolean,
): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setTranslationCacheEnabled(translationCacheEnabled);
  });
}

export async function saveMaxRecentLogs(maxRecentLogs: number): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setMaxRecentLogs(maxRecentLogs);
  });
}

export async function saveMaxCacheEntries(maxCacheEntries: number): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setMaxCacheEntries(maxCacheEntries);
  });
}

export async function saveRuntimeMode(runtimeMode: RuntimeMode): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await setRuntimeMode(runtimeMode, `Runtime mode manually switched to ${runtimeMode}.`);
  });
}

export async function resetRuntimeMode(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetRuntimeModeState();
  });
}

export async function runResetCaches(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetCaches();
  });
}

export async function runResetCapabilityCache(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetCapabilityCache();
  });
}

export async function runResetRecipeCache(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetRecipeCacheOnly();
  });
}

export async function runResetTranslationCache(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetTranslationCacheOnly();
  });
}

export async function runResetProviderStates(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetProviderStates();
  });
}

export async function runResetAllSettings(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await resetAllSettings();
  });
}

export async function initializeWebLlm(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfterProviderTask("provider.initialize", "webllm");
}

export async function warmupWebLlm(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfterProviderTask("provider.warmup", "webllm");
}

export async function retryWebLlm(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(retryWebLlmOffscreenRuntime);
}

export async function cancelWebLlm(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    const settings = await getTranslationSettings();
    const webllmConfig = getProviderSettingsEntry(settings, "webllm");
    const { unloadWebLlmRuntime } = await loadWebLlmRuntime();
    await unloadWebLlmRuntime(webllmConfig.model ?? DEFAULT_WEBLLM_MODEL);
  });
}

export async function initializeWasmNmt(): Promise<RuntimeSummary> {
  const providerContext = await getCurrentLanguagePairProviderContext();
  return refreshRuntimeSummaryAfterProviderTask("provider.initialize", "wasm-nmt", providerContext);
}

export async function retryWasmNmt(): Promise<RuntimeSummary> {
  return initializeWasmNmt();
}

export async function clearWasmNmtCaches(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await clearWasmNmtRuntimeCaches();
  });
}

export async function openCurrentPageLanguageSwitcherHint(): Promise<string> {
  const activeTab = await getActiveTab();
  if (!activeTab?.id) {
    return "No active browser tab is available right now.";
  }

  await browser.tabs.update(activeTab.id, { active: true });
  return "The floating language switcher is injected into the active page. Reload the page once if you do not see it yet.";
}
