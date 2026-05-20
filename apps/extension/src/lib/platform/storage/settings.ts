import type {
  AiProviderOverride,
  AiSettings,
  OpenAiCompatibleProviderConfig,
} from "~/lib/domains/ai/types";
import { normalizeAiModelRef } from "~/lib/domains/ai/model-ref";
import { normalizeDebugActionIds, type DebugActionId } from "~/lib/support/debug/actions";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { storageLocalGet, storageLocalSet } from "~/lib/platform/storage/local";
import {
  createExclusiveFallbackTranslationSettings,
  getFallbackProviderConfig,
  getFallbackProviderPriority,
  normalizeFallbackTranslationSettings,
  type FallbackTranslationMode,
  type FallbackTranslationSettings,
  type TranslationProviderUserConfig,
} from "~/lib/domains/translation/selection";
import {
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_WEBLLM_MODEL,
} from "~/lib/domains/translation/provider-definitions";
import {
  normalizeRegisteredTranslationProviderId,
  type TranslationProviderId,
  type TranslationTransport,
} from "~/lib/domains/translation/providers/base";
import {
  DEFAULT_PROVIDER_RUNTIME_SETTINGS,
  DEFAULT_SYSTEM_TUNING,
  DEFAULT_USER_SETTINGS,
  getProviderRuntimeSettingsSlice,
  getSystemTuningSlice,
  getUserSettingsSlice,
  normalizeAiProviderIds,
  normalizeAiProviderOverride,
  normalizeCustomProviderConfig,
  normalizeProviderRuntimeSettings,
  normalizeProviderString,
  normalizeSystemTuning,
  normalizeUserSettings,
  resolveRuntimePolicy,
  syncLegacyProviderRuntimeFields,
  type DefaultMode,
  type DefaultPageBehavior,
  type DetectionStrictness,
  type LocaleNormalizationStrategy,
  type ProviderRuntimeSettings,
  type ProviderSettingsEntry,
  type QualityStrategy,
  type ResolvedRuntimePolicy,
  type StartupMode,
  type SystemTuning,
  type ThemePreference,
  type UserSettings,
} from "~/lib/domains/settings/index";

export type {
  DefaultMode,
  DefaultPageBehavior,
  DetectionStrictness,
  LocaleNormalizationStrategy,
  ProviderRuntimeSettings,
  ProviderSettingsEntry,
  QualityStrategy,
  ResolvedRuntimePolicy,
  StartupMode,
  SystemTuning,
  ThemePreference,
  UserSettings,
} from "~/lib/domains/settings/index";

export interface ExtensionSettings extends UserSettings, SystemTuning, ProviderRuntimeSettings {}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  ...DEFAULT_USER_SETTINGS,
  ...DEFAULT_SYSTEM_TUNING,
  ...DEFAULT_PROVIDER_RUNTIME_SETTINGS,
};

function normalizeSettings(
  storedSettings: Partial<ExtensionSettings> | undefined,
): ExtensionSettings {
  const userSettings = normalizeUserSettings(storedSettings);
  const systemTuning = normalizeSystemTuning(storedSettings);
  const providerRuntime = syncLegacyProviderRuntimeFields({
    ...normalizeProviderRuntimeSettings(storedSettings),
    fallbackTranslation: userSettings.fallbackTranslation,
  });

  return {
    ...userSettings,
    ...systemTuning,
    ...providerRuntime,
  };
}

type FallbackTranslationPatch = Omit<
  Partial<FallbackTranslationSettings>,
  "selection" | "providerConfigs"
> & {
  selection?: Partial<FallbackTranslationSettings["selection"]>;
  providerConfigs?: Partial<Record<string, Partial<TranslationProviderUserConfig>>>;
};

function mergeFallbackTranslationPatch(
  current: FallbackTranslationSettings,
  patch: FallbackTranslationPatch | undefined,
): FallbackTranslationSettings {
  if (!patch) {
    return current;
  }

  return normalizeFallbackTranslationSettings({
    ...current,
    ...patch,
    selection: patch.selection
      ? {
          ...current.selection,
          ...patch.selection,
        }
      : current.selection,
    providerConfigs: patch.providerConfigs
      ? (Object.fromEntries(
          Object.entries({
            ...current.providerConfigs,
            ...Object.fromEntries(
              Object.entries(patch.providerConfigs).map(([providerId, providerConfig]) => [
                providerId,
                {
                  ...current.providerConfigs[providerId],
                  ...providerConfig,
                },
              ]),
            ),
          }),
        ) as FallbackTranslationSettings["providerConfigs"])
      : current.providerConfigs,
  });
}

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await storageLocalGet<ExtensionSettings>(STORAGE_KEYS.settings);
  return normalizeSettings(stored[STORAGE_KEYS.settings] as Partial<ExtensionSettings> | undefined);
}

export async function getUserSettings(): Promise<UserSettings> {
  return getUserSettingsSlice(await getSettings());
}

export async function getSystemTuning(): Promise<SystemTuning> {
  return getSystemTuningSlice(await getSettings());
}

export async function getProviderRuntimeSettings(): Promise<ProviderRuntimeSettings> {
  return getProviderRuntimeSettingsSlice(await getSettings());
}

export async function getResolvedRuntimePolicy(): Promise<ResolvedRuntimePolicy> {
  return resolveRuntimePolicy(await getSettings());
}

export async function updateSettings(
  patch: Partial<Omit<ExtensionSettings, "ai" | "fallbackTranslation">> & {
    ai?: Partial<AiSettings>;
    fallbackTranslation?: FallbackTranslationPatch;
  },
): Promise<ExtensionSettings> {
  const currentSettings = await getSettings();
  const nextSettings = normalizeSettings({
    ...currentSettings,
    ...patch,
    ai: patch.ai
      ? {
          ...currentSettings.ai,
          ...patch.ai,
        }
      : currentSettings.ai,
    fallbackTranslation: mergeFallbackTranslationPatch(
      currentSettings.fallbackTranslation,
      patch.fallbackTranslation,
    ),
  });

  await storageLocalSet({
    [STORAGE_KEYS.settings]: nextSettings,
  });

  return nextSettings;
}

export async function getFallbackTranslationSettings(): Promise<FallbackTranslationSettings> {
  return (await getSettings()).fallbackTranslation;
}

export function getProviderSettingsEntry(
  settings: ExtensionSettings,
  providerId: TranslationProviderId,
): ProviderSettingsEntry {
  return getFallbackProviderConfig(settings.fallbackTranslation, providerId);
}

export function getFallbackTranslationProviderIds(
  settings: ExtensionSettings,
): TranslationProviderId[] {
  return getFallbackProviderPriority(settings.fallbackTranslation);
}

export function getSelectedFallbackProviderId(
  settings: Pick<ExtensionSettings, "fallbackTranslation">,
): TranslationProviderId {
  return settings.fallbackTranslation.selection.selectedProviderId;
}

export async function setFallbackTranslationMode(
  mode: FallbackTranslationMode,
): Promise<ExtensionSettings> {
  return updateSettings({
    fallbackTranslation: {
      mode,
    },
  });
}

export async function setSelectedFallbackProvider(
  providerId: TranslationProviderId,
): Promise<ExtensionSettings> {
  const normalizedProviderId =
    normalizeRegisteredTranslationProviderId(providerId) ??
    DEFAULT_SETTINGS.fallbackTranslation.selection.selectedProviderId;

  return updateSettings({
    fallbackTranslation: {
      selection: {
        selectedProviderId: normalizedProviderId,
      },
    },
  });
}

export async function setExclusiveFallbackProvider(
  providerId: TranslationProviderId,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  const nextFallback = createExclusiveFallbackTranslationSettings(
    settings.fallbackTranslation,
    providerId,
  );

  return updateSettings({
    fallbackTranslation: {
      mode: nextFallback.mode,
      selection: nextFallback.selection,
      providerConfigs: nextFallback.providerConfigs,
    },
  });
}

export async function setSelectedFallbackModel(model: string): Promise<ExtensionSettings> {
  return updateSettings({
    fallbackTranslation: {
      selection: {
        selectedModel: normalizeProviderString(model),
      },
    },
  });
}

export async function setFallbackProviderConfig(
  providerId: TranslationProviderId,
  patch: Partial<TranslationProviderUserConfig>,
): Promise<ExtensionSettings> {
  return updateSettings({
    fallbackTranslation: {
      providerConfigs: {
        [providerId]: patch,
      },
    },
  });
}

export async function setDefaultTargetLanguage(
  defaultTargetLanguage: string,
): Promise<ExtensionSettings> {
  return updateSettings({ defaultTargetLanguage });
}

export async function setSourceLanguage(sourceLanguage: string): Promise<ExtensionSettings> {
  return updateSettings({ sourceLanguage });
}

export async function setThemePreference(
  themePreference: ThemePreference,
): Promise<ExtensionSettings> {
  return updateSettings({ themePreference });
}

export async function setDefaultMode(defaultMode: DefaultMode): Promise<ExtensionSettings> {
  return updateSettings({ defaultMode });
}

export async function setNativeFirst(nativeFirst: boolean): Promise<ExtensionSettings> {
  return updateSettings({ nativeFirst });
}

export async function setAutoSwitchToDefaultLanguage(
  autoSwitchToDefaultLanguage: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({ autoSwitchToDefaultLanguage });
}

export async function setDefaultPageBehavior(
  defaultPageBehavior: DefaultPageBehavior,
): Promise<ExtensionSettings> {
  return updateSettings({ defaultPageBehavior });
}

export async function setShowFloatingSwitcher(
  showFloatingSwitcher: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({ showFloatingSwitcher });
}

export function createRecipeSiteHost(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

export function isRecipeSiteDisabled(url: string, settings: ExtensionSettings): boolean {
  const host = createRecipeSiteHost(url);
  return Boolean(host && settings.disabledRecipeHosts.includes(host));
}

export async function setDisabledRecipeHosts(
  disabledRecipeHosts: string[],
): Promise<ExtensionSettings> {
  return updateSettings({
    disabledRecipeHosts: disabledRecipeHosts.filter(
      (value, index, collection) => Boolean(value) && collection.indexOf(value) === index,
    ),
  });
}

export async function disableRecipeForHost(host: string): Promise<ExtensionSettings> {
  const settings = await getSettings();
  if (!host || settings.disabledRecipeHosts.includes(host)) {
    return settings;
  }

  return setDisabledRecipeHosts([...settings.disabledRecipeHosts, host]);
}

export async function enableRecipeForHost(host: string): Promise<ExtensionSettings> {
  const settings = await getSettings();
  if (!host) {
    return settings;
  }

  return setDisabledRecipeHosts(settings.disabledRecipeHosts.filter((value) => value !== host));
}

export async function setDebug(debug: boolean): Promise<ExtensionSettings> {
  return updateSettings({ debug });
}

export async function setDebugEnabledActions(
  debugEnabledActions: DebugActionId[],
): Promise<ExtensionSettings> {
  return updateSettings({
    debugEnabledActions: normalizeDebugActionIds(debugEnabledActions),
  });
}

export async function setOllamaBaseUrl(ollamaBaseUrl: string): Promise<ExtensionSettings> {
  const normalizedBaseUrl = normalizeProviderString(ollamaBaseUrl) ?? DEFAULT_OLLAMA_BASE_URL;
  return updateSettings({
    ollamaBaseUrl: normalizedBaseUrl,
    fallbackTranslation: {
      providerConfigs: {
        ollama: {
          baseUrl: normalizedBaseUrl,
        },
      },
    },
  });
}

export async function setPreferredOllamaModel(
  preferredOllamaModel: string,
): Promise<ExtensionSettings> {
  const normalizedModel = normalizeProviderString(preferredOllamaModel) ?? "";
  return updateSettings({
    preferredOllamaModel: normalizedModel,
    fallbackTranslation: {
      providerConfigs: {
        ollama: {
          model: normalizedModel,
        },
      },
    },
  });
}

export async function setOllamaAutoDetect(ollamaAutoDetect: boolean): Promise<ExtensionSettings> {
  return updateSettings({ ollamaAutoDetect });
}

export async function setWebllmEnabled(webllmEnabled: boolean): Promise<ExtensionSettings> {
  return updateSettings({
    webllmEnabled,
    fallbackTranslation: {
      providerConfigs: {
        webllm: {
          enabled: webllmEnabled,
        },
      },
    },
  });
}

export async function setWebllmAutoWarmup(webllmAutoWarmup: boolean): Promise<ExtensionSettings> {
  return updateSettings({
    webllmAutoWarmup,
    fallbackTranslation: {
      providerConfigs: {
        webllm: {
          loadPolicy: webllmAutoWarmup ? "eager" : "manual",
        },
      },
    },
  });
}

export async function setPreferredWebllmModel(
  preferredWebllmModel: string,
): Promise<ExtensionSettings> {
  const normalizedModel = normalizeProviderString(preferredWebllmModel) ?? DEFAULT_WEBLLM_MODEL;
  return updateSettings({
    preferredWebllmModel: normalizedModel,
    fallbackTranslation: {
      providerConfigs: {
        webllm: {
          model: normalizedModel,
        },
      },
    },
  });
}

export async function setStartupMode(startupMode: StartupMode): Promise<ExtensionSettings> {
  return updateSettings({ startupMode });
}

export async function setWasmNmtEnabled(wasmNmtEnabled: boolean): Promise<ExtensionSettings> {
  return updateSettings({
    wasmNmtEnabled,
    fallbackTranslation: {
      providerConfigs: {
        "wasm-nmt": {
          enabled: wasmNmtEnabled,
        },
      },
    },
  });
}

export async function setWasmNmtAutoInitialize(
  wasmNmtAutoInitialize: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({
    wasmNmtAutoInitialize,
    fallbackTranslation: {
      providerConfigs: {
        "wasm-nmt": {
          loadPolicy: wasmNmtAutoInitialize ? "eager" : "on-select",
        },
      },
    },
  });
}

export async function setProviderEnabled(
  providerId: TranslationProviderId,
  enabled: boolean,
): Promise<ExtensionSettings> {
  return setFallbackProviderConfig(providerId, {
    enabled,
  });
}

export async function setProviderTransport(
  providerId: TranslationProviderId,
  transport: TranslationTransport,
): Promise<ExtensionSettings> {
  return setFallbackProviderConfig(providerId, {
    transport,
  });
}

export async function setProviderBaseUrl(
  providerId: TranslationProviderId,
  baseUrl: string,
): Promise<ExtensionSettings> {
  const normalizedBaseUrl = normalizeProviderString(baseUrl);
  return updateSettings({
    ...(providerId === "ollama"
      ? {
          ollamaBaseUrl: normalizedBaseUrl ?? DEFAULT_OLLAMA_BASE_URL,
        }
      : {}),
    fallbackTranslation: {
      providerConfigs: {
        [providerId]: {
          baseUrl: normalizedBaseUrl,
        },
      },
    },
  });
}

export async function setProviderModel(
  providerId: TranslationProviderId,
  model: string,
): Promise<ExtensionSettings> {
  const normalizedModel = normalizeProviderString(model);
  return updateSettings({
    ...(providerId === "ollama"
      ? {
          preferredOllamaModel: normalizedModel ?? "",
        }
      : providerId === "webllm"
        ? {
            preferredWebllmModel: normalizedModel ?? DEFAULT_WEBLLM_MODEL,
          }
        : {}),
    fallbackTranslation: {
      providerConfigs: {
        [providerId]: {
          model: normalizedModel,
        },
      },
    },
  });
}

export async function setFallbackProviderConfigField(
  providerId: TranslationProviderId,
  fieldKey: string,
  value: string | boolean,
): Promise<ExtensionSettings> {
  switch (fieldKey) {
    case "enabled":
      return setProviderEnabled(providerId, Boolean(value));
    case "transport":
      return setProviderTransport(providerId, value as TranslationTransport);
    case "baseUrl":
      return setProviderBaseUrl(providerId, String(value));
    case "model": {
      const normalizedModel = normalizeProviderString(String(value));
      return updateSettings({
        ...(providerId === "ollama"
          ? {
              preferredOllamaModel: normalizedModel ?? "",
            }
          : providerId === "webllm"
            ? {
                preferredWebllmModel: normalizedModel ?? DEFAULT_WEBLLM_MODEL,
              }
            : {}),
        fallbackTranslation: {
          selection: {
            selectedModel: normalizedModel,
          },
          providerConfigs: {
            [providerId]: {
              model: normalizedModel,
            },
          },
        },
      });
    }
    case "loadPolicy":
      return setFallbackProviderConfig(providerId, {
        loadPolicy: (String(value) || undefined) as TranslationProviderUserConfig["loadPolicy"],
      });
    case "registryUrl":
      return setFallbackProviderConfig(providerId, {
        registryUrl: normalizeProviderString(String(value)),
      });
    case "apiKeyRef":
      return setFallbackProviderConfig(providerId, {
        apiKeyRef: normalizeProviderString(String(value)),
      });
    case "region":
      return setFallbackProviderConfig(providerId, {
        region: normalizeProviderString(String(value)),
      });
    default:
      return getSettings();
  }
}

export async function setDetectionStrictness(
  detectionStrictness: DetectionStrictness,
): Promise<ExtensionSettings> {
  return updateSettings({ detectionStrictness });
}

export async function setLocaleNormalizationStrategy(
  localeNormalizationStrategy: LocaleNormalizationStrategy,
): Promise<ExtensionSettings> {
  return updateSettings({ localeNormalizationStrategy });
}

export async function setLlmRecipeAssistEnabled(
  llmRecipeAssistEnabled: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({ llmRecipeAssistEnabled });
}

export async function setRecipeCacheEnabled(
  recipeCacheEnabled: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({
    recipeCacheEnabled,
    enableSiteRecipeCache: recipeCacheEnabled,
  });
}

export async function setRecipeCacheTtlHours(
  recipeCacheTtlHours: number,
): Promise<ExtensionSettings> {
  return updateSettings({ recipeCacheTtlHours });
}

export async function setMinConfidenceForSkippingLlm(
  minConfidenceForSkippingLlm: number,
): Promise<ExtensionSettings> {
  return updateSettings({ minConfidenceForSkippingLlm });
}

export async function setAutoVerify(autoVerify: boolean): Promise<ExtensionSettings> {
  return updateSettings({ autoVerify });
}

export async function setAutoFallback(autoFallback: boolean): Promise<ExtensionSettings> {
  return updateSettings({ autoFallback });
}

export async function setQualityStrategy(
  qualityStrategy: QualityStrategy,
): Promise<ExtensionSettings> {
  return updateSettings({ qualityStrategy });
}

export async function setMaxRetry(maxRetry: number): Promise<ExtensionSettings> {
  return updateSettings({ maxRetry });
}

export async function setAllowRecipeAutoPromote(
  allowRecipeAutoPromote: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({ allowRecipeAutoPromote });
}

export async function setDiagnosticsEnabled(
  diagnosticsEnabled: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({ diagnosticsEnabled });
}

export async function setPerformanceTracingEnabled(
  performanceTracingEnabled: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({ performanceTracingEnabled });
}

export async function setCacheEnabled(cacheEnabled: boolean): Promise<ExtensionSettings> {
  return updateSettings({ cacheEnabled });
}

export async function setTranslationCacheEnabled(
  translationCacheEnabled: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({ translationCacheEnabled });
}

export async function setOllamaHealthCheckIntervalMinutes(
  ollamaHealthCheckIntervalMinutes: number,
): Promise<ExtensionSettings> {
  return updateSettings({ ollamaHealthCheckIntervalMinutes });
}

export async function setMaxRecentLogs(maxRecentLogs: number): Promise<ExtensionSettings> {
  return updateSettings({ maxRecentLogs });
}

export async function setMaxCacheEntries(maxCacheEntries: number): Promise<ExtensionSettings> {
  return updateSettings({ maxCacheEntries });
}

export async function setAiSmallModel(smallModel?: string): Promise<ExtensionSettings> {
  return updateSettings({
    ai: {
      smallModel: normalizeAiModelRef(smallModel),
    },
  });
}

export async function setAiEnabledProviders(
  enabledProviders: string[],
): Promise<ExtensionSettings> {
  return updateSettings({
    ai: {
      enabledProviders: normalizeAiProviderIds(enabledProviders),
    },
  });
}

export async function setAiDisabledProviders(
  disabledProviders: string[],
): Promise<ExtensionSettings> {
  return updateSettings({
    ai: {
      disabledProviders: normalizeAiProviderIds(disabledProviders),
    },
  });
}

export async function setAiProviderOverride(
  providerId: string,
  patch: Partial<AiProviderOverride>,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    ai: {
      providerOverrides: {
        ...settings.ai.providerOverrides,
        [providerId]: {
          ...settings.ai.providerOverrides[providerId],
          ...normalizeAiProviderOverride(patch as AiProviderOverride),
        },
      },
    },
  });
}

export async function setAiCustomProvider(
  config: OpenAiCompatibleProviderConfig,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  const normalized = normalizeCustomProviderConfig(config.providerId, config);
  if (!normalized) {
    return settings;
  }

  return updateSettings({
    ai: {
      customProviders: {
        ...settings.ai.customProviders,
        [normalized.providerId]: normalized,
      },
    },
  });
}

export async function removeAiCustomProvider(providerId: string): Promise<ExtensionSettings> {
  const settings = await getSettings();
  const customProviders = { ...settings.ai.customProviders };
  delete customProviders[providerId];

  return updateSettings({
    ai: {
      customProviders,
    },
  });
}

export async function setAiRetryCount(retryCount: number): Promise<ExtensionSettings> {
  return updateSettings({
    ai: {
      retryCount,
    },
  });
}

export async function setAiTimeout(timeoutMs: number | false): Promise<ExtensionSettings> {
  return updateSettings({
    ai: {
      timeoutMs,
    },
  });
}

export async function setAiCatalogMaxAgeHours(
  catalogMaxAgeHours: number,
): Promise<ExtensionSettings> {
  return updateSettings({
    ai: {
      catalogMaxAgeHours,
    },
  });
}
