import type { SearchableSelectOption } from "../components/controls/SearchableSelect.types";
import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardTranslator } from "./dashboard-i18n";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import type {
  BasicSettingsModel,
  CacheExperimentalModel,
  DiagnosticsSettingsModel,
  GeneralSettingsModel,
  LanguageBehaviorModel,
  ProvidersExperimentalModel,
} from "./settings-page-model-types";

interface ProviderCollections {
  systemProviders: AppSettingsSummary["providers"];
  managedProviders: AppSettingsSummary["providers"];
  selectedFallbackProvider: AppSettingsSummary["providers"][number] | null;
}

function isLocalTranslationEngine(provider: AppSettingsSummary["providers"][number]): boolean {
  return provider.kind === "provider" && provider.isRemote !== true;
}

function isRemoteTranslationEngine(provider: AppSettingsSummary["providers"][number]): boolean {
  return provider.kind === "provider" && provider.isRemote === true;
}

export function createProviderCollections(summary: AppSettingsSummary): ProviderCollections {
  const systemProviders = summary.providers.filter((provider) => provider.kind === "system");
  const managedProviders = summary.providers.filter((provider) => provider.kind === "provider");
  const selectedFallbackProvider =
    managedProviders.find(
      (provider) =>
        provider.id === summary.settings.fallbackTranslation.selection.selectedProviderId,
    ) ?? null;

  return {
    systemProviders,
    managedProviders,
    selectedFallbackProvider,
  };
}

export function createFallbackProviderOptions(
  managedProviders: AppSettingsSummary["providers"],
): SearchableSelectOption[] {
  return managedProviders.map((provider) => ({
    value: provider.id as TranslationProviderId,
    label: provider.name,
    keywords: [provider.role, provider.providerClass, ...provider.badges],
  }));
}

export function createBasicSettingsModel(
  summary: AppSettingsSummary,
  sourceLanguageOptions: Array<{ code: string; label: string }>,
  targetLanguageOptions: Array<{ code: string; label: string }>,
  i18n: DashboardTranslator,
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
      targetLanguageOptions,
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
        selectedProvider?.name ??
        summary.fallbackProviderDefinition?.name ??
        i18n.t("settings.provider.notSelected"),
      localTranslationEngineId:
        (localTranslationEngine?.id as TranslationProviderId | undefined) ?? null,
      remoteTranslationEngineId:
        (remoteTranslationEngine?.id as TranslationProviderId | undefined) ?? null,
    },
  };
}

export function createGeneralSettingsModel(
  summary: AppSettingsSummary,
  languageOptions: Array<{ code: string; label: string }>,
  themeOptions: SearchableSelectOption[],
  startupBehaviorOptions: SearchableSelectOption[],
): GeneralSettingsModel {
  return {
    defaultTargetLanguage: summary.settings.defaultTargetLanguage,
    themePreference: summary.settings.themePreference,
    startupMode: summary.settings.startupMode,
    nativeFirst: summary.settings.nativeFirst,
    autoSwitchToDefaultLanguage: summary.settings.autoSwitchToDefaultLanguage,
    themeOptions,
    startupBehaviorOptions,
    languageOptions,
  };
}

export function createLanguageBehaviorModel(
  summary: AppSettingsSummary,
  sourceLanguageOptions: Array<{ code: string; label: string }>,
  defaultPageBehaviorOptions: SearchableSelectOption[],
  detectionOptions: SearchableSelectOption[],
  normalizationOptions: SearchableSelectOption[],
): LanguageBehaviorModel {
  return {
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
  };
}

export function createDiagnosticsSettingsModel(
  summary: AppSettingsSummary,
): DiagnosticsSettingsModel {
  return {
    debug: summary.settings.debug,
    diagnosticsEnabled: summary.settings.diagnosticsEnabled,
    performanceTracingEnabled: summary.settings.performanceTracingEnabled,
    maxRecentLogs: summary.settings.maxRecentLogs,
  };
}

export function createProvidersExperimentalModel(
  summary: AppSettingsSummary,
  collections: ProviderCollections,
): ProvidersExperimentalModel {
  return {
    nativeFirst: summary.settings.nativeFirst,
    systemProviders: collections.systemProviders,
    managedProviders: collections.managedProviders,
    selectedFallbackProvider: collections.selectedFallbackProvider,
    fallbackProviderDefinition: summary.fallbackProviderDefinition,
    ai: summary.ai,
    ollama: summary.ollama,
    customProviders: summary.settings.ai.customProviders,
  };
}

export function createCacheExperimentalModel(
  summary: AppSettingsSummary,
  startupBehaviorOptions: SearchableSelectOption[],
): CacheExperimentalModel {
  return {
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
  };
}
