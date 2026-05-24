import {
  COMMON_LANGUAGE_OPTIONS,
  START_BEHAVIOR_OPTIONS,
  THEME_OPTIONS,
  type AppSettingsSummary,
} from "./app-settings-summary";
import type { SearchableSelectOption } from "../components/controls/SearchableSelect.types";
import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import {
  createWasmNmtRuntimeLoadModel,
  createWebLlmRuntimeLoadModel,
  type WasmNmtRuntimeLoadModel,
  type WebLlmRuntimeLoadModel,
} from "~/lib/support/observability/runtime-load-models";
import type {
  DefaultPageBehavior,
  DetectionStrictness,
  LocaleNormalizationStrategy,
  StartupMode,
  ThemePreference,
} from "~/lib/domains/settings/store";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

export interface SettingsPageModel {
  readinessLabel?: string;
  basic: BasicSettingsModel;
  general: GeneralSettingsModel;
  language: LanguageBehaviorModel;
  fallback: FallbackSettingsModel;
  webllm: WebLlmSettingsModel;
  diagnostics: DiagnosticsSettingsModel;
  providersExperimental: ProvidersExperimentalModel;
  cacheExperimental: CacheExperimentalModel;
}

export interface BasicSettingsModel {
  language: BasicLanguageSettingsModel;
  behavior: BasicBehaviorSettingsModel;
  privacy: BasicPrivacySettingsModel;
}

export interface BasicLanguageSettingsModel {
  defaultTargetLanguage: string;
  sourceLanguage: string;
  targetLanguageOptions: Array<{ code: string; label: string }>;
  sourceLanguageOptions: Array<{ code: string; label: string }>;
}

export interface BasicBehaviorSettingsModel {
  showPageLanguageButton: boolean;
  offerSwitchWhenSiteSupportsTargetLanguage: boolean;
  useSiteLanguageWhenAvailable: boolean;
}

export interface BasicPrivacySettingsModel {
  preferLocalTranslation: boolean;
  askBeforeUsingRemoteProviders: boolean;
  selectedTranslationEngineLabel: string;
  localTranslationEngineId: TranslationProviderId | null;
  remoteTranslationEngineId: TranslationProviderId | null;
}

export interface GeneralSettingsModel {
  defaultTargetLanguage: string;
  themePreference: ThemePreference;
  startupMode: StartupMode;
  nativeFirst: boolean;
  autoSwitchToDefaultLanguage: boolean;
  themeOptions: SearchableSelectOption[];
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
  selectedProviderId: TranslationProviderId;
  fallbackProviderOptions: SearchableSelectOption[];
  fallbackProviderDefinition: AppSettingsSummary["fallbackProviderDefinition"];
  fallbackProviderConfigFields: Array<
    AppSettingsSummary["fallbackProviderConfigFields"][number] & {
      control: "input" | "select" | "switch";
      hint: string;
      placeholder: string;
      selectOptions?: readonly { value: string; label: string }[];
    }
  >;
  webllmModelLoad: WebLlmFallbackModelLoad | null;
  wasmNmtModelLoad: WasmNmtFallbackModelLoad | null;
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

export type WebLlmFallbackModelLoad = WebLlmRuntimeLoadModel;

export type WasmNmtFallbackModelLoad = WasmNmtRuntimeLoadModel;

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
  startupMode: StartupMode;
  startupBehaviorOptions: SearchableSelectOption[];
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
  | "basic"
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

function getConfiguredFallbackWebLlmModel(summary: AppSettingsSummary): string {
  const modelField = summary.fallbackProviderConfigFields.find((field) => field.key === "model");
  const configuredModel = typeof modelField?.value === "string" ? modelField.value.trim() : "";

  return configuredModel || summary.settings.preferredWebllmModel || "";
}

function createWebLlmFallbackModelLoad(
  summary: AppSettingsSummary,
): WebLlmFallbackModelLoad | null {
  return createWebLlmRuntimeLoadModel({
    selectedProviderId: summary.settings.fallbackTranslation.selection.selectedProviderId,
    model: getConfiguredFallbackWebLlmModel(summary),
    runtimeState: summary.runtime.webllmRuntimeState,
    cachedModels: summary.webllmCachedModels,
    fallbackState: "checking",
  });
}

function createWasmNmtFallbackModelLoad(
  summary: AppSettingsSummary,
): WasmNmtFallbackModelLoad | null {
  const selectedProviderId = summary.settings.fallbackTranslation.selection.selectedProviderId;
  if (selectedProviderId !== "wasm-nmt") {
    return null;
  }

  return createWasmNmtRuntimeLoadModel({
    selectedProviderId,
    runtimeState: summary.runtime.wasmNmtRuntimeState,
    sourceLanguage:
      summary.runtime.currentLanguagePair.source || summary.settings.sourceLanguage || "auto",
    targetLanguage:
      summary.runtime.currentLanguagePair.target || summary.settings.defaultTargetLanguage,
  });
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

function createStringSelectOptions(
  values: string[] | undefined,
): Array<{ value: string; label: string }> | undefined {
  const normalizedValues = values?.filter((value) => value.trim().length > 0);

  return normalizedValues?.length
    ? normalizedValues.map((value) => ({
        value,
        label: value,
      }))
    : undefined;
}

function getProviderConfigFieldSelectOptions(
  field: ProviderConfigField,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
): readonly { value: string; label: string }[] | undefined {
  if (field.options?.length) {
    return field.options;
  }

  if (field.key !== "model") {
    return undefined;
  }

  if (summary.fallbackProviderDefinition?.id === "webllm") {
    return resolveWebLlmModelOptions(String(field.value ?? ""), options).map((option) => ({
      value: option.value,
      label: option.label,
    }));
  }

  return createStringSelectOptions(field.suggestions);
}

function getProviderConfigFieldControl(
  field: ProviderConfigField,
  selectOptions: readonly { value: string; label: string }[] | undefined,
): "input" | "select" | "switch" {
  if (field.type === "boolean") {
    return "switch";
  }

  return selectOptions?.length ? "select" : "input";
}

function createWebLlmSettingsRuntimeStateFallback(model: string): StoredWebLlmRuntimeState {
  return {
    state: "checking",
    model,
    supported: true,
    host: "none",
    transport: "none",
    updatedAt: new Date().toISOString(),
  };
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
    state: summary.runtime.webllmRuntimeState ?? createWebLlmSettingsRuntimeStateFallback(model),
    cachedModels: summary.webllmCachedModels,
  };
}

function isLocalTranslationEngine(provider: AppSettingsSummary["providers"][number]): boolean {
  return provider.kind === "provider" && provider.isRemote !== true;
}

function isRemoteTranslationEngine(provider: AppSettingsSummary["providers"][number]): boolean {
  return provider.kind === "provider" && provider.isRemote === true;
}

function createBasicSettingsModel(
  summary: AppSettingsSummary,
  sourceLanguageOptions: Array<{ code: string; label: string }>,
): BasicSettingsModel {
  const selectedProviderId = summary.settings.fallbackTranslation.selection.selectedProviderId;
  const managedProviders = summary.providers.filter((provider) => provider.kind === "provider");
  const selectedProvider =
    managedProviders.find((provider) => provider.id === selectedProviderId) ?? null;
  const selectedProviderIsRemote = selectedProvider?.isRemote === true;
  const localTranslationEngine =
    managedProviders.find(
      (provider) => provider.id === selectedProviderId && isLocalTranslationEngine(provider),
    ) ?? managedProviders.find(isLocalTranslationEngine);
  const remoteTranslationEngine =
    managedProviders.find(
      (provider) => provider.id === selectedProviderId && isRemoteTranslationEngine(provider),
    ) ?? managedProviders.find(isRemoteTranslationEngine);

  return {
    language: {
      defaultTargetLanguage: summary.settings.defaultTargetLanguage,
      sourceLanguage: summary.settings.sourceLanguage,
      targetLanguageOptions: COMMON_LANGUAGE_OPTIONS,
      sourceLanguageOptions,
    },
    behavior: {
      showPageLanguageButton: summary.settings.showFloatingSwitcher,
      offerSwitchWhenSiteSupportsTargetLanguage:
        summary.settings.defaultPageBehavior !== "manual-only",
      useSiteLanguageWhenAvailable: summary.settings.nativeFirst,
    },
    privacy: {
      preferLocalTranslation: !selectedProviderIsRemote,
      askBeforeUsingRemoteProviders: !summary.settings.autoFallback,
      selectedTranslationEngineLabel:
        selectedProvider?.name ?? summary.fallbackProviderDefinition?.name ?? "Not selected",
      localTranslationEngineId:
        (localTranslationEngine?.id as TranslationProviderId | undefined) ?? null,
      remoteTranslationEngineId:
        (remoteTranslationEngine?.id as TranslationProviderId | undefined) ?? null,
    },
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
  const fallbackProviderConfigFields = summary.fallbackProviderConfigFields.map((field) => {
    const selectOptions = getProviderConfigFieldSelectOptions(field, summary, options);

    return {
      ...field,
      control: getProviderConfigFieldControl(field, selectOptions),
      hint: getProviderConfigFieldHint(field),
      placeholder: getProviderConfigFieldPlaceholder(field),
      selectOptions,
    };
  });

  return {
    readinessLabel: getReadinessLabel(summary),
    basic: createBasicSettingsModel(summary, sourceLanguageOptions),
    general: {
      defaultTargetLanguage: summary.settings.defaultTargetLanguage,
      themePreference: summary.settings.themePreference,
      startupMode: summary.settings.startupMode,
      nativeFirst: summary.settings.nativeFirst,
      autoSwitchToDefaultLanguage: summary.settings.autoSwitchToDefaultLanguage,
      themeOptions,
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
      selectedProviderId: summary.settings.fallbackTranslation.selection.selectedProviderId,
      fallbackProviderOptions,
      fallbackProviderDefinition: summary.fallbackProviderDefinition,
      fallbackProviderConfigFields,
      webllmModelLoad: createWebLlmFallbackModelLoad(summary),
      wasmNmtModelLoad: createWasmNmtFallbackModelLoad(summary),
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
      startupMode: summary.settings.startupMode,
      startupBehaviorOptions,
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
