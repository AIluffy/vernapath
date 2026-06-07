import { focusActiveTabForLanguageSwitcher } from "~/lib/platform/browser/language-switcher-tab";
import {
  getProviderRuntimeStatus,
  initializeProviderRuntime,
  warmupProviderRuntime,
} from "~/lib/platform/messaging/provider-runtime-client";
import {
  resetAllSettings,
  resetCapabilityCache,
  resetProviderStates,
  resetRecipeCacheOnly,
  resetTranslationCacheOnly,
} from "~/lib/platform/runtime/reset-manager";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
  setProviderModel,
  setActiveTranslationProvider,
} from "~/lib/domains/translation/settings-store";
import { DEFAULT_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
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
    await setActiveTranslationProvider("webllm");
    await getProviderRuntimeStatus("webllm", {
      enabled: true,
    });
  });
}

export async function connectWasmNmt(): Promise<RuntimeSummary> {
  const providerContext = await getCurrentLanguagePairProviderContext();
  return refreshRuntimeSummaryAfter(async () => {
    await setActiveTranslationProvider("wasm-nmt");
    await getProviderRuntimeStatus("wasm-nmt", {
      enabled: true,
      ...providerContext,
    });
  });
}

export async function switchWebllmModel(webllmModel: string): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    const settings = await getTranslationSettings();
    const webllmConfig = getProviderSettingsEntry(settings, "webllm");
    const { ensureWebLlmInitialized, unloadWebLlmRuntime } = await loadWebLlmRuntime();
    await unloadWebLlmRuntime(webllmConfig.model ?? DEFAULT_WEBLLM_MODEL);
    await setProviderModel("webllm", webllmModel);

    if (webllmConfig.enabled === false) {
      return;
    }

    if (webllmConfig.loadPolicy === "eager") {
      await ensureWebLlmInitialized(webllmModel);
      return;
    }

    await unloadWebLlmRuntime(webllmModel);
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
  return refreshRuntimeSummaryAfter(async () => {
    await initializeProviderRuntime("webllm");
  });
}

export async function warmupWebLlm(): Promise<RuntimeSummary> {
  return refreshRuntimeSummaryAfter(async () => {
    await warmupProviderRuntime("webllm");
  });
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
  return refreshRuntimeSummaryAfter(async () => {
    await initializeProviderRuntime("wasm-nmt", providerContext);
  });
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
  const result = await focusActiveTabForLanguageSwitcher();
  if (result.status === "missing-tab") {
    return "No active browser tab is available right now.";
  }

  return "The floating language switcher is injected into the active page. Reload the page once if you do not see it yet.";
}
