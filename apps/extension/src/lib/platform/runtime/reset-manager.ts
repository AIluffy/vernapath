import { clearCapabilityCache } from "~/lib/domains/language/capability-cache";
import { clearRecipeCache } from "~/lib/domains/language/recipe-cache";
import { clearTranslationCache } from "~/lib/domains/translation/cache";
import { clearRecentLogEvents } from "~/lib/support/shared/logger";
import { resetMetrics } from "~/lib/support/shared/metrics";
import { resetRuntimeModeState } from "~/lib/platform/runtime/mode-manager";
import { resetAiSettings } from "~/lib/domains/ai/settings-store";
import { resetSettings } from "~/lib/domains/settings/store";
import { resetTranslationSettings } from "~/lib/domains/translation/settings-store";
import {
  clearStoredProviderStates,
  clearStoredTabSessionStates,
} from "~/lib/platform/storage/state";

async function clearWasmNmtRuntimeCaches(): Promise<void> {
  const { clearRuntimeCaches } =
    await import("~/lib/domains/translation/providers/wasm-nmt-runtime");
  await clearRuntimeCaches();
}

async function unloadWebLlmRuntime(): Promise<void> {
  const { unloadWebLlmRuntime } = await import("~/lib/domains/ai/runtime/webllm-runtime");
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
  await Promise.allSettled([unloadWebLlmRuntime(), clearWasmNmtRuntimeCaches()]);
  await clearStoredProviderStates();
  await resetRuntimeModeState();
  await clearStoredTabSessionStates();
  await clearRecentLogEvents();
}

export async function resetAllSettings(): Promise<void> {
  await resetSettings();
  await resetTranslationSettings();
  await resetAiSettings();
  await resetCaches();
  await resetProviderStates();
}
