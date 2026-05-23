import { refreshAiCatalog } from "~/lib/domains/ai/catalog";
import { clearAiProviderCredentials, setAiProviderCredentials } from "~/lib/domains/ai/credentials";
import { refreshAiGatewayProviderHealth } from "~/lib/domains/ai/gateway";
import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
import { inspectOllamaEndpoint, DEFAULT_OLLAMA_BASE_URL } from "~/lib/domains/ai/providers/ollama";
import { getFallbackProviderConfig } from "~/lib/domains/translation/selection";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import { clearRuntimeModeOverride } from "~/lib/platform/runtime/mode-manager";
import {
  getProviderSettingsEntry,
  getSettings,
  removeAiCustomProvider,
  setAiCatalogMaxAgeHours,
  setAiCustomProvider,
  setAiDisabledProviders,
  setAiEnabledProviders,
  setAiProviderOverride,
  setAiRetryCount,
  setAiSmallModel,
  setAiTimeout,
  setAutoFallback,
  setAutoSwitchToDefaultLanguage,
  setAutoVerify,
  setCacheEnabled,
  setDebug,
  setDefaultMode,
  setDefaultPageBehavior,
  setDefaultTargetLanguage,
  setDetectionStrictness,
  setDiagnosticsEnabled,
  setExclusiveFallbackProvider,
  setFallbackTranslationMode,
  setLlmRecipeAssistEnabled,
  setLocaleNormalizationStrategy,
  setMaxCacheEntries,
  setMaxRecentLogs,
  setMaxRetry,
  setMinConfidenceForSkippingLlm,
  setNativeFirst,
  setOllamaAutoDetect,
  setOllamaBaseUrl,
  setOllamaHealthCheckIntervalMinutes,
  setPerformanceTracingEnabled,
  setProviderBaseUrl,
  setProviderEnabled,
  setProviderModel,
  setProviderTransport,
  setPreferredOllamaModel,
  setQualityStrategy,
  setRecipeCacheEnabled,
  setRecipeCacheTtlHours,
  setSelectedFallbackModel,
  setShowFloatingSwitcher,
  setSourceLanguage,
  setStartupMode,
  setThemePreference,
  setTranslationCacheEnabled,
  setWasmNmtAutoInitialize,
  setWasmNmtEnabled,
  setWebllmAutoWarmup,
  setWebllmEnabled,
  updateSettings,
  type DefaultMode,
  type DefaultPageBehavior,
  type DetectionStrictness,
  type LocaleNormalizationStrategy,
  type QualityStrategy,
  type StartupMode,
  type ThemePreference,
} from "~/lib/platform/storage/settings";
import { setLightweightMode } from "~/lib/platform/storage/state";
import {
  clearWasmNmtCaches,
  initializeWasmNmt,
  initializeWebLlm,
  openCurrentPageLanguageSwitcherHint,
  retryWasmNmt,
  retryWebLlm,
  runResetAllSettings,
  runResetCapabilityCache,
  runResetProviderStates,
  runResetRecipeCache,
  runResetTranslationCache,
  switchPreferredWebllmModel,
  warmupWebLlm,
} from "~/lib/support/observability/runtime-actions";
import type { RuntimeSummary } from "~/lib/support/observability/runtime-summary";
import type { AppSettingsSummary } from "./app-settings-types";
import {
  buildOllamaBaseUrl,
  dedupeStrings,
  parseDelimitedProviderIds,
} from "./app-settings-parsers";
import { getAppSettingsSummary } from "./app-settings-summary-builder";

async function refreshAfter(action: () => Promise<void>): Promise<AppSettingsSummary> {
  await action();
  return getAppSettingsSummary();
}

export async function saveDefaultLanguage(
  defaultTargetLanguage: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDefaultTargetLanguage(defaultTargetLanguage);
  });
}

export async function saveSourceLanguageValue(sourceLanguage: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setSourceLanguage(sourceLanguage);
  });
}

export async function saveNativeFirstEnabled(nativeFirst: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setNativeFirst(nativeFirst);
  });
}

export async function saveAutoSwitchToDefaultLanguage(
  autoSwitchToDefaultLanguage: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAutoSwitchToDefaultLanguage(autoSwitchToDefaultLanguage);
  });
}

export async function saveDefaultPageBehaviorValue(
  defaultPageBehavior: DefaultPageBehavior,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDefaultPageBehavior(defaultPageBehavior);
  });
}

export async function saveShowFloatingSwitcherValue(
  showFloatingSwitcher: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setShowFloatingSwitcher(showFloatingSwitcher);
  });
}

export async function saveThemePreferenceValue(
  themePreference: ThemePreference,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setThemePreference(themePreference);
  });
}

export async function applyModePreset(defaultMode: DefaultMode): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDefaultMode(defaultMode);

    if (defaultMode === "lite") {
      await updateSettings({
        startupMode: "lite",
        fallbackTranslation: {
          mode: "strict-selected-provider",
        },
      });
      await setLightweightMode(true);
    } else if (defaultMode === "balanced") {
      await updateSettings({
        startupMode: "auto",
        fallbackTranslation: {
          mode: "auto-fallback",
        },
      });
      await setLightweightMode(false);
    } else {
      await updateSettings({
        startupMode: "enhanced",
        fallbackTranslation: {
          mode: "auto-fallback",
        },
      });
      await setLightweightMode(false);
    }

    await clearRuntimeModeOverride();
  });
}

export async function saveAppStartBehavior(startupMode: StartupMode): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setStartupMode(startupMode);
    await clearRuntimeModeOverride();
  });
}

export async function saveFallbackTranslationModeValue(
  mode: "strict-selected-provider" | "auto-fallback",
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setFallbackTranslationMode(mode);
  });
}

export async function saveSelectedFallbackProviderValue(
  providerId: TranslationProviderId,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setExclusiveFallbackProvider(providerId);
  });
}

export async function saveSelectedFallbackModelValue(model: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setSelectedFallbackModel(model);
  });
}

export async function saveProviderEnabled(
  providerId: TranslationProviderId,
  enabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderEnabled(providerId, enabled);
  });
}

export async function saveProviderTransport(
  providerId: TranslationProviderId,
  transport: RuntimeSummary["providers"][number]["transport"],
): Promise<AppSettingsSummary> {
  if (!transport) {
    return getAppSettingsSummary();
  }

  return refreshAfter(async () => {
    await setProviderTransport(providerId, transport);
  });
}

export async function saveProviderBaseUrl(
  providerId: TranslationProviderId,
  baseUrl: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderBaseUrl(providerId, baseUrl);
  });
}

export async function saveProviderModel(
  providerId: TranslationProviderId,
  model: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderModel(providerId, model);
  });
}

export async function saveSelectedFallbackProviderConfigFieldValue(
  providerId: TranslationProviderId,
  fieldKey: string,
  value: string | boolean,
): Promise<AppSettingsSummary> {
  switch (fieldKey) {
    case "enabled":
      return saveProviderEnabled(providerId, Boolean(value));
    case "transport":
      return saveProviderTransport(
        providerId,
        value as RuntimeSummary["providers"][number]["transport"],
      );
    case "baseUrl":
      return saveProviderBaseUrl(providerId, String(value));
    case "model":
      return saveSelectedFallbackModelValue(String(value));
    case "loadPolicy":
      return refreshAfter(async () => {
        await updateSettings({
          fallbackTranslation: {
            providerConfigs: {
              [providerId]: {
                loadPolicy: (String(value) || undefined) as ReturnType<
                  typeof getFallbackProviderConfig
                >["loadPolicy"],
              },
            },
          },
        });
      });
    case "registryUrl":
      return refreshAfter(async () => {
        await updateSettings({
          fallbackTranslation: {
            providerConfigs: {
              [providerId]: {
                registryUrl: String(value) || undefined,
              },
            },
          },
        });
      });
    case "apiKeyRef":
      return refreshAfter(async () => {
        await updateSettings({
          fallbackTranslation: {
            providerConfigs: {
              [providerId]: {
                apiKeyRef: String(value) || undefined,
              },
            },
          },
        });
      });
    case "region":
      return refreshAfter(async () => {
        await updateSettings({
          fallbackTranslation: {
            providerConfigs: {
              [providerId]: {
                region: String(value) || undefined,
              },
            },
          },
        });
      });
    default:
      return getAppSettingsSummary();
  }
}

export async function saveAiSmallModelValue(
  smallModel: string | undefined,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiSmallModel(smallModel?.trim() || undefined);
  });
}

export async function saveAiEnabledProvidersValue(
  enabledProviders: string[] | string,
): Promise<AppSettingsSummary> {
  const nextEnabledProviders = Array.isArray(enabledProviders)
    ? enabledProviders
    : parseDelimitedProviderIds(enabledProviders);

  return refreshAfter(async () => {
    await setAiEnabledProviders(nextEnabledProviders);
  });
}

export async function saveAiDisabledProvidersValue(
  disabledProviders: string[] | string,
): Promise<AppSettingsSummary> {
  const nextDisabledProviders = Array.isArray(disabledProviders)
    ? disabledProviders
    : parseDelimitedProviderIds(disabledProviders);

  return refreshAfter(async () => {
    await setAiDisabledProviders(nextDisabledProviders);
  });
}

export async function saveAiRetryCountValue(retryCount: number): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiRetryCount(retryCount);
  });
}

export async function saveAiTimeoutValue(timeoutMs: number | false): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiTimeout(timeoutMs);
  });
}

export async function saveAiCatalogMaxAgeHoursValue(
  catalogMaxAgeHours: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiCatalogMaxAgeHours(catalogMaxAgeHours);
  });
}

export async function saveAiProviderEnabledValue(
  providerId: string,
  enabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    const enabledProviders = enabled
      ? settings.ai.enabledProviders.length > 0
        ? dedupeStrings([...settings.ai.enabledProviders, providerId])
        : settings.ai.enabledProviders
      : settings.ai.enabledProviders.filter((value) => value !== providerId);
    const disabledProviders = enabled
      ? settings.ai.disabledProviders.filter((value) => value !== providerId)
      : dedupeStrings([...settings.ai.disabledProviders, providerId]);

    await setAiEnabledProviders(enabledProviders);
    await setAiDisabledProviders(disabledProviders);
  });
}

export async function saveAiProviderBaseUrlValue(
  providerId: string,
  baseUrl: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    const currentOverride = settings.ai.providerOverrides[providerId];
    await setAiProviderOverride(providerId, {
      ...currentOverride,
      options: {
        ...currentOverride?.options,
        baseUrl: baseUrl.trim() || undefined,
      },
    });
  });
}

export async function saveAiProviderDefaultModelValue(
  providerId: string,
  modelRefOrId: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    const currentOverride = settings.ai.providerOverrides[providerId];
    const normalizedModelId = modelRefOrId.includes("/")
      ? modelRefOrId.slice(modelRefOrId.indexOf("/") + 1)
      : modelRefOrId.trim();

    await setAiProviderOverride(providerId, {
      ...currentOverride,
      defaultModel: normalizedModelId || undefined,
    });
  });
}

export async function saveAiProviderApiKeyValue(
  providerId: string,
  apiKey: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    if (apiKey.trim()) {
      await setAiProviderCredentials(providerId, {
        apiKey: apiKey.trim(),
      });
      return;
    }

    await clearAiProviderCredentials(providerId);
  });
}

export async function clearAiProviderApiKeyAction(providerId: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await clearAiProviderCredentials(providerId);
  });
}

export async function refreshAiCatalogAction(): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    await refreshAiCatalog(settings.ai);
  });
}

export async function refreshAiProviderHealthAction(
  providerId: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await refreshAiGatewayProviderHealth(providerId);
  });
}

export async function saveAiCustomProviderValue(
  config: OpenAiCompatibleProviderConfig,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAiCustomProvider(config);
  });
}

export async function removeAiCustomProviderAction(
  providerId: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await removeAiCustomProvider(providerId);
    await clearAiProviderCredentials(providerId);
  });
}

export async function saveQualityStrategyValue(
  qualityStrategy: QualityStrategy,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setQualityStrategy(qualityStrategy);
  });
}

export async function saveMaxRetryCount(maxRetry: number): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setMaxRetry(maxRetry);
  });
}

export async function saveDetectionStrictnessValue(
  detectionStrictness: DetectionStrictness,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDetectionStrictness(detectionStrictness);
  });
}

export async function saveLocaleNormalizationStrategyValue(
  localeNormalizationStrategy: LocaleNormalizationStrategy,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setLocaleNormalizationStrategy(localeNormalizationStrategy);
  });
}

export async function saveRecipeCacheEnabledValue(
  recipeCacheEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setRecipeCacheEnabled(recipeCacheEnabled);
  });
}

export async function saveLlmRecipeAssistValue(
  llmRecipeAssistEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setLlmRecipeAssistEnabled(llmRecipeAssistEnabled);
  });
}

export async function saveMinConfidenceValue(
  minConfidenceForSkippingLlm: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setMinConfidenceForSkippingLlm(minConfidenceForSkippingLlm);
  });
}

export async function saveAutoVerifyValue(autoVerify: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAutoVerify(autoVerify);
  });
}

export async function saveAutoFallbackValue(autoFallback: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAutoFallback(autoFallback);
  });
}

export async function saveCacheEnabledValue(cacheEnabled: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setCacheEnabled(cacheEnabled);
  });
}

export async function saveTranslationCacheEnabledValue(
  translationCacheEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setTranslationCacheEnabled(translationCacheEnabled);
  });
}

export async function saveRecipeCacheTtlValue(
  recipeCacheTtlHours: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setRecipeCacheTtlHours(recipeCacheTtlHours);
  });
}

export async function saveMaxCacheEntriesValue(
  maxCacheEntries: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setMaxCacheEntries(maxCacheEntries);
  });
}

export async function saveWebllmAutoWarmupValue(
  webllmAutoWarmup: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setWebllmAutoWarmup(webllmAutoWarmup);
  });
}

export async function saveWebllmEnabledValue(webllmEnabled: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setWebllmEnabled(webllmEnabled);
  });
}

export async function saveWasmNmtEnabledValue(
  wasmNmtEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setWasmNmtEnabled(wasmNmtEnabled);
  });
}

export async function saveWasmNmtAutoInitializeValue(
  wasmNmtAutoInitialize: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setWasmNmtAutoInitialize(wasmNmtAutoInitialize);
  });
}

export async function saveDebugValue(debug: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDebug(debug);
  });
}

export async function saveDiagnosticsEnabledValue(
  diagnosticsEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDiagnosticsEnabled(diagnosticsEnabled);
  });
}

export async function savePerformanceTracingEnabledValue(
  performanceTracingEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setPerformanceTracingEnabled(performanceTracingEnabled);
  });
}

export async function saveMaxRecentLogsValue(maxRecentLogs: number): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setMaxRecentLogs(maxRecentLogs);
  });
}

export async function saveOllamaBaseUrlAndPort(
  baseUrl: string,
  port: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setOllamaBaseUrl(buildOllamaBaseUrl(baseUrl, port));
  });
}

export async function saveOllamaAutoDetectValue(
  ollamaAutoDetect: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setOllamaAutoDetect(ollamaAutoDetect);
  });
}

export async function savePreferredOllamaModelValue(
  preferredOllamaModel: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setPreferredOllamaModel(preferredOllamaModel);
  });
}

export async function saveOllamaHealthCheckIntervalValue(
  ollamaHealthCheckIntervalMinutes: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setOllamaHealthCheckIntervalMinutes(ollamaHealthCheckIntervalMinutes);
  });
}

export async function savePreferredWebllmModelValue(
  preferredWebllmModel: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await switchPreferredWebllmModel(preferredWebllmModel);
  });
}

export async function testOllamaConnection(): Promise<AppSettingsSummary> {
  return getAppSettingsSummary();
}

export async function refreshOllamaModels(): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const settings = await getSettings();
    const ollamaSettings = getProviderSettingsEntry(settings, "ollama");
    const inspection = await inspectOllamaEndpoint(
      ollamaSettings.baseUrl ?? DEFAULT_OLLAMA_BASE_URL,
    );
    const preferredModel = ollamaSettings.model || inspection.detectedModel;
    if (preferredModel) {
      await setPreferredOllamaModel(preferredModel);
    }
  });
}

export async function initializeWebLlmProvider(): Promise<AppSettingsSummary> {
  await initializeWebLlm();
  return getAppSettingsSummary();
}

export async function warmupWebLlmProvider(): Promise<AppSettingsSummary> {
  await warmupWebLlm();
  return getAppSettingsSummary();
}

export async function retryWebLlmProvider(): Promise<AppSettingsSummary> {
  await retryWebLlm();
  return getAppSettingsSummary();
}

export async function initializeWasmNmtProvider(): Promise<AppSettingsSummary> {
  await initializeWasmNmt();
  return getAppSettingsSummary();
}

export async function retryWasmNmtProvider(): Promise<AppSettingsSummary> {
  await retryWasmNmt();
  return getAppSettingsSummary();
}

export async function clearWasmNmtCachesAction(): Promise<AppSettingsSummary> {
  await clearWasmNmtCaches();
  return getAppSettingsSummary();
}

export async function resetCapabilityCacheAction(): Promise<AppSettingsSummary> {
  await runResetCapabilityCache();
  return getAppSettingsSummary();
}

export async function resetRecipeCacheAction(): Promise<AppSettingsSummary> {
  await runResetRecipeCache();
  return getAppSettingsSummary();
}

export async function resetTranslationCacheAction(): Promise<AppSettingsSummary> {
  await runResetTranslationCache();
  return getAppSettingsSummary();
}

export async function resetProviderStatesAction(): Promise<AppSettingsSummary> {
  await runResetProviderStates();
  return getAppSettingsSummary();
}

export async function resetAllSettingsAction(): Promise<AppSettingsSummary> {
  await runResetAllSettings();
  return getAppSettingsSummary();
}

export async function openCurrentPageLauncherHint(): Promise<{
  summary: AppSettingsSummary;
  message: string;
}> {
  const message = await openCurrentPageLanguageSwitcherHint();
  return {
    summary: await getAppSettingsSummary(),
    message,
  };
}
