import {
  createDirectSettingSetter,
  updateSettings,
  type SettingsState,
} from "~/lib/domains/settings/store-core";

export const setDetectionStrictness = createDirectSettingSetter("detectionStrictness");

export const setStartupMode = createDirectSettingSetter("startupMode");

export const setLocaleNormalizationStrategy = createDirectSettingSetter(
  "localeNormalizationStrategy",
);

export const setLlmRecipeAssistEnabled = createDirectSettingSetter("llmRecipeAssistEnabled");

export async function setRecipeCacheEnabled(recipeCacheEnabled: boolean): Promise<SettingsState> {
  return updateSettings({
    recipeCacheEnabled,
    enableSiteRecipeCache: recipeCacheEnabled,
  });
}

export const setRecipeCacheTtlHours = createDirectSettingSetter("recipeCacheTtlHours");

export const setMinConfidenceForSkippingLlm = createDirectSettingSetter(
  "minConfidenceForSkippingLlm",
);

export const setAutoVerify = createDirectSettingSetter("autoVerify");

export const setAutoFallback = createDirectSettingSetter("autoFallback");

export const setQualityStrategy = createDirectSettingSetter("qualityStrategy");

export const setMaxRetry = createDirectSettingSetter("maxRetry");

export const setAllowRecipeAutoPromote = createDirectSettingSetter("allowRecipeAutoPromote");

export const setDiagnosticsEnabled = createDirectSettingSetter("diagnosticsEnabled");

export const setPerformanceTracingEnabled = createDirectSettingSetter("performanceTracingEnabled");

export const setCacheEnabled = createDirectSettingSetter("cacheEnabled");

export const setTranslationCacheEnabled = createDirectSettingSetter("translationCacheEnabled");

export const setOllamaHealthCheckIntervalMinutes = createDirectSettingSetter(
  "ollamaHealthCheckIntervalMinutes",
);

export const setMaxRecentLogs = createDirectSettingSetter("maxRecentLogs");

export const setMaxCacheEntries = createDirectSettingSetter("maxCacheEntries");
