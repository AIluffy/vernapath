import { clearCapabilityCache } from "~/modules/language/capability-cache";
import { clearRecipeCache } from "~/modules/language/recipe-cache";
import { clearTranslationCache } from "~/modules/translation/cache";
import { clearRecentLogEvents } from "~/modules/shared/logger";
import { resetMetrics } from "~/modules/shared/metrics";
import { resetRuntimeModeState } from "~/modules/runtime/mode-manager";
import { DEFAULT_SETTINGS, updateSettings } from "~/modules/storage/settings";
import { clearStoredProviderStates, clearStoredTabSessionStates } from "~/modules/storage/state";

export async function resetCaches(): Promise<void> {
  clearCapabilityCache();
  await clearRecipeCache();
  await clearTranslationCache();
  await clearStoredTabSessionStates();
  await resetMetrics();
}

export async function resetProviderStates(): Promise<void> {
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
