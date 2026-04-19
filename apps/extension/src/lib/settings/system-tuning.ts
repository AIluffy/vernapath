import type { SystemTuning } from "./types";

export const DEFAULT_SYSTEM_TUNING: SystemTuning = {
  enableSiteRecipeCache: true,
  startupMode: "auto",
  detectionStrictness: "balanced",
  localeNormalizationStrategy: "smart",
  llmRecipeAssistEnabled: true,
  recipeCacheEnabled: true,
  recipeCacheTtlHours: 168,
  minConfidenceForSkippingLlm: 0.74,
  autoVerify: false,
  autoFallback: true,
  qualityStrategy: "balanced",
  maxRetry: 2,
  allowRecipeAutoPromote: true,
  diagnosticsEnabled: true,
  performanceTracingEnabled: true,
  cacheEnabled: true,
  translationCacheEnabled: true,
  ollamaHealthCheckIntervalMinutes: 5,
  maxRecentLogs: 20,
  maxCacheEntries: 200,
};

export function normalizeSystemTuning(
  storedSettings: Partial<SystemTuning> | undefined,
): SystemTuning {
  const merged = {
    ...DEFAULT_SYSTEM_TUNING,
    ...storedSettings,
  } satisfies SystemTuning;

  if (typeof merged.enableSiteRecipeCache === "boolean") {
    merged.recipeCacheEnabled = merged.enableSiteRecipeCache;
  }

  return merged;
}
