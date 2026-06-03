import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";
import type { SettingsLogicalSection } from "./settings-page-model-types";

const SECTION_FIELD_ALLOWLIST = {
  basic: [
    "defaultTargetLanguage",
    "sourceLanguage",
    "nativeFirst",
    "defaultPageBehavior",
    "showFloatingSwitcher",
    "autoFallback",
    "fallbackTranslation",
  ],
  general: [
    "defaultTargetLanguage",
    "themePreference",
    "startupMode",
    "nativeFirst",
    "autoSwitchToDefaultLanguage",
  ],
  language: [
    "sourceLanguage",
    "defaultPageBehavior",
    "detectionStrictness",
    "localeNormalizationStrategy",
    "minConfidenceForSkippingLlm",
    "showFloatingSwitcher",
    "llmRecipeAssistEnabled",
  ],
  fallback: ["nativeFirst", "fallbackTranslation"],
  webllm: ["webllmEnabled", "webllmAutoWarmup", "preferredWebllmModel", "fallbackTranslation"],
  diagnostics: ["debug", "diagnosticsEnabled", "performanceTracingEnabled", "maxRecentLogs"],
  experimental: [
    "startupMode",
    "cacheEnabled",
    "recipeCacheEnabled",
    "translationCacheEnabled",
    "recipeCacheTtlHours",
    "maxCacheEntries",
    "ollamaHealthCheckIntervalMinutes",
    "wasmNmtEnabled",
    "wasmNmtAutoInitialize",
    "ai",
    "ollamaBaseUrl",
    "preferredOllamaModel",
    "ollamaAutoDetect",
  ],
} satisfies Record<SettingsLogicalSection, readonly (keyof AppSettingsSnapshot)[]>;

export function applySettingsSectionPatch(
  settings: AppSettingsSnapshot,
  section: SettingsLogicalSection,
  patch: Partial<AppSettingsSnapshot>,
): AppSettingsSnapshot {
  const allowedFields = new Set<keyof AppSettingsSnapshot>(SECTION_FIELD_ALLOWLIST[section]);
  const filteredPatch = Object.fromEntries(
    Object.entries(patch).filter(([key]) => allowedFields.has(key as keyof AppSettingsSnapshot)),
  ) as Partial<AppSettingsSnapshot>;

  return {
    ...settings,
    ...filteredPatch,
  };
}
