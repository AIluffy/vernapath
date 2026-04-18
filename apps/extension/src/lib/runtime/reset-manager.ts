import { clearCapabilityCache } from "~/lib/language/capability-cache";
import { clearRecipeCache } from "~/lib/language/recipe-cache";
import { clearTranslationCache } from "~/lib/translation/cache";
import { clearRecentLogEvents } from "~/lib/shared/logger";
import { resetMetrics } from "~/lib/shared/metrics";
import { resetRuntimeModeState } from "~/lib/runtime/mode-manager";
import { unloadWebLlmRuntime } from "~/lib/ai/runtime/webllm-runtime";
import { DEFAULT_SETTINGS, updateSettings } from "~/lib/storage/settings";
import { clearStoredProviderStates, clearStoredTabSessionStates } from "~/lib/storage/state";
import { clearRuntimeCaches as clearWasmNmtRuntimeCaches } from "~/lib/translation/providers/wasm-nmt-runtime";

export async function resetCapabilityCache(): Promise<void> {
  clearCapabilityCache();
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
  await Promise.allSettled([unloadWebLlmRuntime(), clearWasmNmtRuntimeCaches()]);
  await clearStoredProviderStates();
  await resetRuntimeModeState();
  await clearStoredTabSessionStates();
  await clearRecentLogEvents();
}

export async function resetAllSettings(): Promise<void> {
  await updateSettings(DEFAULT_SETTINGS);
  await resetCaches();
  await resetProviderStates();
}
