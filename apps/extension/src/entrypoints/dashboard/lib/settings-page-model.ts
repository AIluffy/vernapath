import {
  COMMON_LANGUAGE_OPTIONS,
  MODE_PRESETS,
  START_BEHAVIOR_OPTIONS,
  THEME_OPTIONS,
  type AppSettingsSummary,
} from "./app-settings-summary";
import type { SearchableSelectOption } from "../components/controls/SearchableSelect.types";
import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type {
  DefaultMode,
  DefaultPageBehavior,
  DetectionStrictness,
  ExtensionSettings,
  LocaleNormalizationStrategy,
  StartupMode,
  ThemePreference,
} from "~/lib/platform/storage/settings";
import type { FallbackTranslationMode } from "~/lib/domains/translation/selection";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

export interface SettingsPageModel {
  readinessLabel?: string;
  general: GeneralSettingsModel;
  language: LanguageBehaviorModel;
  fallback: FallbackSettingsModel;
  webllm: WebLlmSettingsModel;
  diagnostics: DiagnosticsSettingsModel;
  providersExperimental: ProvidersExperimentalModel;
  cacheExperimental: CacheExperimentalModel;
}

export interface GeneralSettingsModel {
  defaultTargetLanguage: string;
  themePreference: ThemePreference;
  defaultMode: DefaultMode;
  startupMode: StartupMode;
  nativeFirst: boolean;
  autoSwitchToDefaultLanguage: boolean;
  themeOptions: SearchableSelectOption[];
  modePresetOptions: SearchableSelectOption[];
  startupBehaviorOptions: SearchableSelectOption[];
  languageOptions: Array<{ code: string; label: string }>;
}

export interface LanguageBehaviorModel {
  sourceLanguage: string;
  defaultPageBehavior: DefaultPageBehavior;
  detectionStrictness: DetectionStrictness;
  localeNormalizationStrategy: LocaleNormalizationStrategy;
  minConfidenceForSkippingLlm: number;
  showFloatingSwitcher: boolean;
  llmRecipeAssistEnabled: boolean;
  sourceLanguageOptions: Array<{ code: string; label: string }>;
  defaultPageBehaviorOptions: SearchableSelectOption[];
  detectionOptions: SearchableSelectOption[];
  normalizationOptions: SearchableSelectOption[];
}

export interface FallbackSettingsModel {
  nativeFirst: boolean;
  fallbackTranslationMode: FallbackTranslationMode;
  fallbackModeDescription: string;
  selectedProviderId: TranslationProviderId;
  fallbackModeOptions: SearchableSelectOption[];
  fallbackProviderOptions: SearchableSelectOption[];
  fallbackProviderDefinition: AppSettingsSummary["fallbackProviderDefinition"];
  fallbackProviderConfigFields: Array<
    AppSettingsSummary["fallbackProviderConfigFields"][number] & {
      hint: string;
      placeholder: string;
    }
  >;
}

export interface DiagnosticsSettingsModel {
  debug: boolean;
  diagnosticsEnabled: boolean;
  performanceTracingEnabled: boolean;
  maxRecentLogs: number;
  providerSummary: AppSettingsSummary["diagnostics"]["providerSummary"];
  runtimeSummary: AppSettingsSummary["diagnostics"]["runtimeSummary"];
  recentErrors: AppSettingsSummary["diagnostics"]["recentErrors"];
  cacheStats: AppSettingsSummary["diagnostics"]["cacheStats"];
  blockingChecklistItems: AppSettingsSummary["runtime"]["releaseChecklist"];
  reviewChecklistItems: AppSettingsSummary["runtime"]["releaseChecklist"];
}

export interface WebLlmSettingsModel {
  enabled: boolean;
  selectedAsFallback: boolean;
  autoWarmup: boolean;
  model: string;
  modelOptions: WebLlmModelOption[];
  state: StoredWebLlmRuntimeState;
  cachedModels: string[];
}

export interface ProvidersExperimentalModel {
  nativeFirst: boolean;
  systemProviders: AppSettingsSummary["providers"];
  managedProviders: AppSettingsSummary["providers"];
  selectedFallbackProvider: AppSettingsSummary["providers"][number] | null;
  fallbackProviderDefinition: AppSettingsSummary["fallbackProviderDefinition"];
  ai: AppSettingsSummary["ai"];
  ollama: AppSettingsSummary["ollama"];
  customProviders: AppSettingsSummary["settings"]["ai"]["customProviders"];
}

export interface CacheExperimentalModel {
  cacheEnabled: boolean;
  recipeCacheEnabled: boolean;
  translationCacheEnabled: boolean;
  recipeCacheTtlHours: number;
  maxCacheEntries: number;
  ollamaHealthCheckIntervalMinutes: number;
  wasmNmtEnabled: boolean;
  wasmNmtAutoInitialize: boolean;
}

export type SettingsLogicalSection =
  | "general"
  | "language"
  | "fallback"
  | "webllm"
  | "diagnostics"
  | "experimental";

export interface BuildSettingsPageModelOptions {
  webllmModelOptions?: WebLlmModelOption[];
}

type ProviderConfigField = AppSettingsSummary["fallbackProviderConfigFields"][number];

const SECTION_FIELD_ALLOWLIST = {
  general: [
    "defaultTargetLanguage",
    "themePreference",
    "defaultMode",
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
} satisfies Record<SettingsLogicalSection, readonly (keyof ExtensionSettings)[]>;

export function applySettingsSectionPatch(
  settings: ExtensionSettings,
  section: SettingsLogicalSection,
  patch: Partial<ExtensionSettings>,
): ExtensionSettings {
  const allowedFields = new Set<keyof ExtensionSettings>(SECTION_FIELD_ALLOWLIST[section]);
  const filteredPatch = Object.fromEntries(
    Object.entries(patch).filter(([key]) => allowedFields.has(key as keyof ExtensionSettings)),
  ) as Partial<ExtensionSettings>;

  return {
    ...settings,
    ...filteredPatch,
  };
}

function getFallbackModeDescription(mode: FallbackTranslationMode): string {
  return mode === "auto-fallback"
    ? "Keep native-first behavior, then let the runtime recover automatically when fallback translation is needed."
    : "Keep native-first behavior, then lock fallback translation to the provider you selected.";
}

function getProviderConfigFieldHint(field: ProviderConfigField): string {
  return field.required ? `${field.description} Required.` : field.description;
}

function getProviderConfigFieldPlaceholder(field: ProviderConfigField): string {
  if (field.placeholder) {
    return field.placeholder;
  }

  if (field.key === "model") {
    return "Enter a model identifier";
  }

  return field.type === "url" ? "https://example.com" : "";
}

function getReadinessLabel(summary: AppSettingsSummary): string | undefined {
  const blockedCount = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "blocked",
  ).length;
  if (blockedCount > 0) {
    return `${blockedCount} environment issue${blockedCount > 1 ? "s" : ""} need attention`;
  }

  const reviewCount = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "needs-review",
  ).length;
  if (reviewCount > 0) {
    return `${reviewCount} runtime check${reviewCount > 1 ? "s" : ""} waiting for review`;
  }

  const readyProviders = summary.providers.filter((provider) => provider.state === "ready").length;
  return readyProviders > 0
    ? `${readyProviders} provider${readyProviders > 1 ? "s" : ""} ready`
    : undefined;
}

function createWebLlmRuntimeStateFallback(model: string): StoredWebLlmRuntimeState {
  return {
    state: "checking",
    model,
    supported: true,
    host: "none",
    transport: "none",
    updatedAt: new Date().toISOString(),
  };
}

function createFallbackWebLlmModelOption(model: string): WebLlmModelOption {
  return {
    value: model,
    label: model,
    vram: 0,
    contextWindow: 4096,
    lowResource: false,
    family: "Other",
  };
}

function resolveWebLlmModelOptions(
  model: string,
  options: BuildSettingsPageModelOptions,
): WebLlmModelOption[] {
  if (options.webllmModelOptions && options.webllmModelOptions.length > 0) {
    return options.webllmModelOptions;
  }

  return model ? [createFallbackWebLlmModelOption(model)] : [];
}

function createWebLlmSettingsModel(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
): WebLlmSettingsModel {
  const model = summary.settings.preferredWebllmModel || "";

  return {
    enabled: summary.settings.webllmEnabled,
    selectedAsFallback:
      summary.settings.fallbackTranslation.selection.selectedProviderId === "webllm",
    autoWarmup: summary.settings.webllmAutoWarmup,
    model,
    modelOptions: resolveWebLlmModelOptions(model, options),
    state: summary.runtime.webllmRuntimeState ?? createWebLlmRuntimeStateFallback(model),
    cachedModels: summary.webllmCachedModels,
  };
}

export function buildSettingsPageModel(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions = {},
): SettingsPageModel {
  const themeOptions: SearchableSelectOption[] = THEME_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    keywords:
      option.value === "system" ? ["auto", "os", "appearance"] : [option.value, "appearance"],
  }));

  const modePresetOptions: SearchableSelectOption[] = Object.values(MODE_PRESETS).map((preset) => ({
    value: preset.id,
    label: preset.title,
    keywords: [preset.useCase, preset.strategy, preset.description],
  }));

  const startupBehaviorOptions: SearchableSelectOption[] = START_BEHAVIOR_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    keywords:
      option.value === "lite"
        ? ["minimal", "lightweight"]
        : option.value === "auto"
          ? ["adaptive", "balanced"]
          : ["eager", "warmup", "quality"],
  }));

  const detectionOptions: SearchableSelectOption[] = [
    { value: "relaxed", label: "Relaxed", keywords: ["faster", "lenient"] },
    { value: "balanced", label: "Balanced", keywords: ["default", "recommended"] },
    { value: "strict", label: "Strict", keywords: ["conservative", "careful"] },
  ];

  const normalizationOptions: SearchableSelectOption[] = [
    { value: "smart", label: "Smart", keywords: ["recommended", "normalized"] },
    { value: "exact", label: "Exact", keywords: ["strict", "full locale"] },
    { value: "base-locale", label: "Base Locale", keywords: ["language only", "variants"] },
  ];

  const fallbackModeOptions: SearchableSelectOption[] = [
    {
      value: "auto-fallback",
      label: "Automatic recovery",
      keywords: ["recommended", "automatic", "recovery"],
    },
    {
      value: "strict-selected-provider",
      label: "Selected provider only",
      keywords: ["single provider", "deterministic", "strict"],
    },
  ];

  const defaultPageBehaviorOptions: SearchableSelectOption[] = [
    {
      value: "unavailable-only",
      label: "Unavailable only",
      keywords: ["recommended", "native-first"],
    },
    { value: "ask-first", label: "Ask first", keywords: ["confirm", "prompt"] },
    { value: "always-switch", label: "Always switch", keywords: ["automatic", "aggressive"] },
    { value: "manual-only", label: "Manual only", keywords: ["never auto", "hands-on"] },
  ];

  const sourceLanguageOptions = [
    { code: "auto", label: "Auto detect" },
    ...COMMON_LANGUAGE_OPTIONS,
  ];
  const systemProviders = summary.providers.filter((provider) => provider.kind === "system");
  const managedProviders = summary.providers.filter(
    (provider) =>
      provider.kind === "provider" && provider.id !== "gateway" && provider.id !== "lmstudio",
  );
  const selectedFallbackProvider =
    managedProviders.find(
      (provider) =>
        provider.id === summary.settings.fallbackTranslation.selection.selectedProviderId,
    ) ?? null;
  const fallbackProviderOptions = managedProviders.map((provider) => ({
    value: provider.id as TranslationProviderId,
    label: provider.name,
    keywords: [provider.role, provider.providerClass, ...provider.badges],
  }));
  const blockingChecklistItems = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "blocked",
  );
  const reviewChecklistItems = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "needs-review",
  );

  return {
    readinessLabel: getReadinessLabel(summary),
    general: {
      defaultTargetLanguage: summary.settings.defaultTargetLanguage,
      themePreference: summary.settings.themePreference,
      defaultMode: summary.settings.defaultMode,
      startupMode: summary.settings.startupMode,
      nativeFirst: summary.settings.nativeFirst,
      autoSwitchToDefaultLanguage: summary.settings.autoSwitchToDefaultLanguage,
      themeOptions,
      modePresetOptions,
      startupBehaviorOptions,
      languageOptions: COMMON_LANGUAGE_OPTIONS,
    },
    language: {
      sourceLanguage: summary.settings.sourceLanguage,
      defaultPageBehavior: summary.settings.defaultPageBehavior,
      detectionStrictness: summary.settings.detectionStrictness,
      localeNormalizationStrategy: summary.settings.localeNormalizationStrategy,
      minConfidenceForSkippingLlm: summary.settings.minConfidenceForSkippingLlm,
      showFloatingSwitcher: summary.settings.showFloatingSwitcher,
      llmRecipeAssistEnabled: summary.settings.llmRecipeAssistEnabled,
      sourceLanguageOptions,
      defaultPageBehaviorOptions,
      detectionOptions,
      normalizationOptions,
    },
    fallback: {
      nativeFirst: summary.settings.nativeFirst,
      fallbackTranslationMode: summary.fallbackTranslationMode,
      fallbackModeDescription: getFallbackModeDescription(summary.fallbackTranslationMode),
      selectedProviderId: summary.settings.fallbackTranslation.selection.selectedProviderId,
      fallbackModeOptions,
      fallbackProviderOptions,
      fallbackProviderDefinition: summary.fallbackProviderDefinition,
      fallbackProviderConfigFields: summary.fallbackProviderConfigFields.map((field) => ({
        ...field,
        hint: getProviderConfigFieldHint(field),
        placeholder: getProviderConfigFieldPlaceholder(field),
      })),
    },
    webllm: createWebLlmSettingsModel(summary, options),
    diagnostics: {
      debug: summary.settings.debug,
      diagnosticsEnabled: summary.settings.diagnosticsEnabled,
      performanceTracingEnabled: summary.settings.performanceTracingEnabled,
      maxRecentLogs: summary.settings.maxRecentLogs,
      providerSummary: summary.diagnostics.providerSummary,
      runtimeSummary: summary.diagnostics.runtimeSummary,
      recentErrors: summary.diagnostics.recentErrors,
      cacheStats: summary.diagnostics.cacheStats,
      blockingChecklistItems,
      reviewChecklistItems,
    },
    providersExperimental: {
      nativeFirst: summary.settings.nativeFirst,
      systemProviders,
      managedProviders,
      selectedFallbackProvider,
      fallbackProviderDefinition: summary.fallbackProviderDefinition,
      ai: summary.ai,
      ollama: summary.ollama,
      customProviders: summary.settings.ai.customProviders,
    },
    cacheExperimental: {
      cacheEnabled: summary.settings.cacheEnabled,
      recipeCacheEnabled: summary.settings.recipeCacheEnabled,
      translationCacheEnabled: summary.settings.translationCacheEnabled,
      recipeCacheTtlHours: summary.settings.recipeCacheTtlHours,
      maxCacheEntries: summary.settings.maxCacheEntries,
      ollamaHealthCheckIntervalMinutes: summary.settings.ollamaHealthCheckIntervalMinutes,
      wasmNmtEnabled: summary.settings.wasmNmtEnabled,
      wasmNmtAutoInitialize: summary.settings.wasmNmtAutoInitialize,
    },
  };
}
