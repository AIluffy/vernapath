export * from "./types";
export * from "./user-settings";
export * from "./system-tuning";

import type { SystemTuning, UserSettings } from "./types";

export type SettingsState = UserSettings & SystemTuning;

export function normalizeProviderString(value: string | undefined): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
}

export function getUserSettingsSlice(settings: Partial<SettingsState>): UserSettings {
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
  } as UserSettings;
}

export function getSystemTuningSlice(settings: Partial<SettingsState>): SystemTuning {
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
  } as SystemTuning;
}
