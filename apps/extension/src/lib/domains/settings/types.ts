import type { AiSettings, OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
import type { DebugActionId } from "~/lib/support/debug/actions";
import type {
  FallbackTranslationSettings,
  TranslationProviderUserConfig,
} from "~/lib/domains/translation/selection";

export type StartupMode = "lite" | "auto" | "enhanced";
export type DefaultMode = "lite" | "balanced" | "quality";
export type DefaultPageBehavior =
  | "unavailable-only"
  | "ask-first"
  | "always-switch"
  | "manual-only";
export type DetectionStrictness = "relaxed" | "balanced" | "strict";
export type LocaleNormalizationStrategy = "smart" | "exact" | "base-locale";
export type QualityStrategy = "speed" | "balanced" | "quality";
export type ThemePreference = "system" | "light" | "dark";
export type ProviderSettingsEntry = TranslationProviderUserConfig;

export interface UserSettings {
  themePreference: ThemePreference;
  sourceLanguage: string;
  defaultTargetLanguage: string;
  defaultMode: DefaultMode;
  nativeFirst: boolean;
  autoSwitchToDefaultLanguage: boolean;
  defaultPageBehavior: DefaultPageBehavior;
  showFloatingSwitcher: boolean;
  disabledRecipeHosts: string[];
  debug: boolean;
  debugEnabledActions: DebugActionId[];
  fallbackTranslation: FallbackTranslationSettings;
}

export interface SystemTuning {
  enableSiteRecipeCache: boolean;
  startupMode: StartupMode;
  detectionStrictness: DetectionStrictness;
  localeNormalizationStrategy: LocaleNormalizationStrategy;
  llmRecipeAssistEnabled: boolean;
  recipeCacheEnabled: boolean;
  recipeCacheTtlHours: number;
  minConfidenceForSkippingLlm: number;
  autoVerify: boolean;
  autoFallback: boolean;
  qualityStrategy: QualityStrategy;
  maxRetry: number;
  allowRecipeAutoPromote: boolean;
  diagnosticsEnabled: boolean;
  performanceTracingEnabled: boolean;
  cacheEnabled: boolean;
  translationCacheEnabled: boolean;
  ollamaHealthCheckIntervalMinutes: number;
  maxRecentLogs: number;
  maxCacheEntries: number;
}

export interface ProviderRuntimeSettings {
  ai: AiSettings;
  ollamaBaseUrl: string;
  preferredOllamaModel: string;
  ollamaAutoDetect: boolean;
  webllmEnabled: boolean;
  webllmAutoWarmup: boolean;
  preferredWebllmModel: string;
  wasmNmtEnabled: boolean;
  wasmNmtAutoInitialize: boolean;
}

export interface ExtensionSettingsShape
  extends UserSettings, SystemTuning, ProviderRuntimeSettings {}

export type CustomProviderSettings = OpenAiCompatibleProviderConfig;
