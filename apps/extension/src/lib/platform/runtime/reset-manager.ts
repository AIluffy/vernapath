import { clearCapabilityCache } from "~/lib/domains/language/capability-cache";
import { clearRecipeCache } from "~/lib/domains/language/recipe-cache";
import { clearTranslationCache } from "~/lib/domains/translation/cache";
import { clearRecentLogEvents } from "~/lib/support/shared/logger";
import { resetMetrics } from "~/lib/support/shared/metrics";
import { resetRuntimeModeState } from "~/lib/platform/runtime/mode-manager";
import { DEFAULT_AI_SETTINGS } from "~/lib/domains/ai/settings-store";
import { replaceSettingsDocument } from "~/lib/domains/settings/document-store";
import { DEFAULT_SETTINGS } from "~/lib/domains/settings/store";
import { normalizeTranslationSettings } from "~/lib/domains/translation/settings-store";
import {
  clearStoredProviderStates,
  clearStoredTabSessionStates,
} from "~/lib/platform/storage/state";

type WasmNmtRuntimeModule = typeof import("~/lib/domains/translation/providers/wasm-nmt-runtime");
type WebLlmRuntimeModule = typeof import("~/lib/domains/ai/runtime/webllm-runtime");

let wasmNmtRuntimeModulePromise: Promise<WasmNmtRuntimeModule> | undefined;
let webLlmRuntimeModulePromise: Promise<WebLlmRuntimeModule> | undefined;

function loadWasmNmtRuntime(): Promise<WasmNmtRuntimeModule> {
  wasmNmtRuntimeModulePromise ??=
    import("~/lib/domains/translation/providers/wasm-nmt-runtime").catch((error: unknown) => {
      wasmNmtRuntimeModulePromise = undefined;
      throw error;
    });

  return wasmNmtRuntimeModulePromise;
}

function loadWebLlmRuntime(): Promise<WebLlmRuntimeModule> {
  webLlmRuntimeModulePromise ??= import("~/lib/domains/ai/runtime/webllm-runtime").catch(
    (error: unknown) => {
      webLlmRuntimeModulePromise = undefined;
      throw error;
    },
  );

  return webLlmRuntimeModulePromise;
}

async function clearWasmNmtRuntimeCaches(): Promise<void> {
  const { clearRuntimeCaches } = await loadWasmNmtRuntime();
  await clearRuntimeCaches();
}

async function unloadWebLlmProviderRuntime(): Promise<void> {
  const { unloadWebLlmRuntime } = await loadWebLlmRuntime();
  await unloadWebLlmRuntime();
}

export async function resetCapabilityCache(): Promise<void> {
  await clearCapabilityCache();
  await clearStoredTabSessionStates();
  await resetMetrics();
}

export async function resetRecipeCacheOnly(): Promise<void> {
  await clearRecipeCache();
  await clearStoredTabSessionStates();
  await resetMetrics();
}

export async function resetTranslationCacheOnly(): Promise<void> {
  await clearTranslationCache();
  await resetMetrics();
}

export async function resetCaches(): Promise<void> {
  await resetCapabilityCache();
  await clearRecipeCache();
  await clearTranslationCache();
}

export async function resetProviderStates(): Promise<void> {
  await Promise.allSettled([unloadWebLlmProviderRuntime(), clearWasmNmtRuntimeCaches()]);
  await clearStoredProviderStates();
  await resetRuntimeModeState();
  await clearStoredTabSessionStates();
  await clearRecentLogEvents();
}

async function resetSettingsDocumentToDefaults(): Promise<void> {
  await replaceSettingsDocument({
    ...DEFAULT_SETTINGS,
    ...normalizeTranslationSettings(undefined),
    ai: DEFAULT_AI_SETTINGS,
  });
}

export async function resetAllSettings(): Promise<void> {
  await resetSettingsDocumentToDefaults();
  await resetCaches();
  await resetProviderStates();
}
