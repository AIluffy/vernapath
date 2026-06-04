import type { AppSettingsSummary } from "./app-settings-summary";
import { DEFAULT_DASHBOARD_TRANSLATOR } from "./dashboard-i18n";
import { createFallbackProviderGroups } from "./settings-page-fallback-providers";
import { createSelectedFallbackProviderConfigFieldModels } from "./settings-page-provider-fields";
import { createProviderWorkspace } from "./settings-page-provider-workspace";
import { createReadinessLabel } from "./settings-page-readiness";
import {
  createDefaultPageBehaviorOptions,
  createDetectionOptions,
  createNormalizationOptions,
  createStartupBehaviorOptions,
  createThemeOptions,
  getLocalizedCommonLanguageOptions,
} from "./settings-page-select-options";
import {
  createBasicSettingsModel,
  createCacheExperimentalModel,
  createDiagnosticsSettingsModel,
  createFallbackProviderOptions,
  createGeneralSettingsModel,
  createLanguageBehaviorModel,
  createProviderCollections,
  createProvidersExperimentalModel,
} from "./settings-page-simple-models";
import {
  createWasmNmtFallbackModelLoad,
  createWebLlmFallbackModelLoad,
  createWebLlmSettingsModel,
} from "./settings-page-webllm";
import type { BuildSettingsPageModelOptions, SettingsPageModel } from "./settings-page-model-types";

export { applySettingsSectionPatch } from "./settings-section-patch";
export type * from "./settings-page-model-types";

export function buildSettingsPageModel(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions = {},
): SettingsPageModel {
  const i18n = options.i18n ?? DEFAULT_DASHBOARD_TRANSLATOR;
  const themeOptions = createThemeOptions(i18n);
  const startupBehaviorOptions = createStartupBehaviorOptions(i18n);
  const detectionOptions = createDetectionOptions(i18n);
  const normalizationOptions = createNormalizationOptions(i18n);
  const defaultPageBehaviorOptions = createDefaultPageBehaviorOptions(i18n);
  const targetLanguageOptions = getLocalizedCommonLanguageOptions(i18n);
  const sourceLanguageOptions = [
    { code: "auto", label: i18n.t("language.auto") },
    ...targetLanguageOptions,
  ];
  const providerCollections = createProviderCollections(summary);
  const fallbackProviderOptions = createFallbackProviderOptions(
    providerCollections.managedProviders,
  );
  const providerGroups = createFallbackProviderGroups(summary, options, i18n);
  const providerWorkspace = createProviderWorkspace(summary, providerGroups, options, i18n);
  const fallbackProviderConfigFields = createSelectedFallbackProviderConfigFieldModels(
    summary,
    options,
    i18n,
  );

  return {
    readinessLabel: createReadinessLabel(summary, i18n),
    basic: createBasicSettingsModel(summary, sourceLanguageOptions, targetLanguageOptions, i18n),
    general: createGeneralSettingsModel(
      summary,
      targetLanguageOptions,
      themeOptions,
      startupBehaviorOptions,
    ),
    language: createLanguageBehaviorModel(
      summary,
      sourceLanguageOptions,
      defaultPageBehaviorOptions,
      detectionOptions,
      normalizationOptions,
    ),
    fallback: {
      nativeFirst: summary.settings.nativeFirst,
      selectedProviderId: summary.settings.fallbackTranslation.selection.selectedProviderId,
      selectedProviderName:
        providerCollections.selectedFallbackProvider?.name ??
        summary.fallbackProviderDefinition?.name ??
        i18n.t("settings.provider.notSelected"),
      fallbackProviderOptions,
      providerGroups,
      fallbackProviderDefinition: summary.fallbackProviderDefinition,
      fallbackProviderConfigFields,
      webllmModelLoad: createWebLlmFallbackModelLoad(summary),
      wasmNmtModelLoad: createWasmNmtFallbackModelLoad(summary),
    },
    webllm: createWebLlmSettingsModel(summary, options),
    diagnostics: createDiagnosticsSettingsModel(summary, i18n),
    providerWorkspace,
    providersExperimental: createProvidersExperimentalModel(summary, providerCollections),
    cacheExperimental: createCacheExperimentalModel(summary, startupBehaviorOptions),
  };
}
