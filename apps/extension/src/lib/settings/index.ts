export * from "./types";
export * from "./user-settings";
export * from "./system-tuning";
export * from "./resolved-policy";

import type {
  ExtensionSettingsShape,
  ProviderRuntimeSettings,
  SystemTuning,
  UserSettings,
} from "./types";

export function getUserSettingsSlice(settings: ExtensionSettingsShape): UserSettings {
  const {
    themePreference,
    sourceLanguage,
    defaultTargetLanguage,
    defaultMode,
    nativeFirst,
    autoSwitchToDefaultLanguage,
    defaultPageBehavior,
    showFloatingSwitcher,
    disabledRecipeHosts,
    debug,
    debugEnabledActions,
    fallbackTranslation,
  } = settings;

  return {
    themePreference,
    sourceLanguage,
    defaultTargetLanguage,
    defaultMode,
    nativeFirst,
    autoSwitchToDefaultLanguage,
    defaultPageBehavior,
    showFloatingSwitcher,
    disabledRecipeHosts,
    debug,
    debugEnabledActions,
    fallbackTranslation,
  };
}

export function getSystemTuningSlice(settings: ExtensionSettingsShape): SystemTuning {
  const {
    enableSiteRecipeCache,
    startupMode,
    detectionStrictness,
    localeNormalizationStrategy,
    llmRecipeAssistEnabled,
    recipeCacheEnabled,
    recipeCacheTtlHours,
    minConfidenceForSkippingLlm,
    autoVerify,
    autoFallback,
    qualityStrategy,
    maxRetry,
    allowRecipeAutoPromote,
    diagnosticsEnabled,
    performanceTracingEnabled,
    cacheEnabled,
    translationCacheEnabled,
    ollamaHealthCheckIntervalMinutes,
    maxRecentLogs,
    maxCacheEntries,
  } = settings;

  return {
    enableSiteRecipeCache,
    startupMode,
    detectionStrictness,
    localeNormalizationStrategy,
    llmRecipeAssistEnabled,
    recipeCacheEnabled,
    recipeCacheTtlHours,
    minConfidenceForSkippingLlm,
    autoVerify,
    autoFallback,
    qualityStrategy,
    maxRetry,
    allowRecipeAutoPromote,
    diagnosticsEnabled,
    performanceTracingEnabled,
    cacheEnabled,
    translationCacheEnabled,
    ollamaHealthCheckIntervalMinutes,
    maxRecentLogs,
    maxCacheEntries,
  };
}

export function getProviderRuntimeSettingsSlice(
  settings: ExtensionSettingsShape,
): ProviderRuntimeSettings {
  const {
    ai,
    ollamaBaseUrl,
    preferredOllamaModel,
    ollamaAutoDetect,
    webllmEnabled,
    webllmAutoWarmup,
    preferredWebllmModel,
    wasmNmtEnabled,
    wasmNmtAutoInitialize,
  } = settings;

  return {
    ai,
    ollamaBaseUrl,
    preferredOllamaModel,
    ollamaAutoDetect,
    webllmEnabled,
    webllmAutoWarmup,
    preferredWebllmModel,
    wasmNmtEnabled,
    wasmNmtAutoInitialize,
  };
}
