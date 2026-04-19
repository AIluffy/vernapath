import appConfig from "~/app.config";
import type {
  AiProviderOverride,
  AiSettings,
  OpenAiCompatibleProviderConfig,
} from "~/lib/ai/types";
import { createAiModelRef, normalizeAiModelRef } from "~/lib/ai/model-ref";
import { normalizeDebugActionIds, type DebugActionId } from "~/lib/debug/actions";
import { STORAGE_KEYS } from "~/lib/storage/keys";
import { storageLocalGet, storageLocalSet } from "~/lib/storage/local";
import {
  DEFAULT_FALLBACK_TRANSLATION_SETTINGS,
  getFallbackProviderConfig,
  getFallbackProviderPriority,
  normalizeFallbackTranslationSettings,
  type FallbackTranslationMode,
  type FallbackTranslationSettings,
  type TranslationProviderUserConfig,
} from "~/lib/translation/selection";
import {
  DEFAULT_LM_STUDIO_BASE_URL,
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_WEBLLM_MODEL,
} from "~/lib/translation/provider-definitions";
import {
  normalizeRegisteredTranslationProviderId,
  type TranslationProviderId,
  type TranslationTransport,
} from "~/lib/translation/providers/base";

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

const DEFAULT_GATEWAY_TIMEOUT_MS = 1_500;
const DEFAULT_AI_CATALOG_MAX_AGE_HOURS = 24;

function normalizeThemePreference(value: string | undefined): ThemePreference {
  if (value === "light" || value === "dark") {
    return value;
  }

  return "system";
}

function normalizeProviderString(value: string | undefined): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
}

function normalizeAiProviderIds(providerIds: readonly string[] | undefined): string[] {
  return (
    providerIds?.filter(
      (providerId, index, collection) =>
        Boolean(providerId?.trim()) && collection.indexOf(providerId) === index,
    ) ?? []
  );
}

function normalizeAiProviderOverride(
  providerOverride: AiProviderOverride | undefined,
): AiProviderOverride | undefined {
  if (!providerOverride) {
    return undefined;
  }

  const normalized: AiProviderOverride = {
    label: normalizeProviderString(providerOverride.label),
    apiUrl: normalizeProviderString(providerOverride.apiUrl),
    defaultModel: normalizeProviderString(providerOverride.defaultModel),
    options: providerOverride.options
      ? {
          baseUrl: normalizeProviderString(providerOverride.options.baseUrl),
          timeoutMs: providerOverride.options.timeoutMs,
          chunkTimeoutMs: providerOverride.options.chunkTimeoutMs,
          healthcheckPath: normalizeProviderString(providerOverride.options.healthcheckPath),
          loadPolicy: providerOverride.options.loadPolicy,
          defaultHeaders:
            providerOverride.options.defaultHeaders &&
            Object.keys(providerOverride.options.defaultHeaders).length > 0
              ? Object.fromEntries(
                  Object.entries(providerOverride.options.defaultHeaders)
                    .map(([key, value]) => [key.trim(), value.trim()])
                    .filter(([key, value]) => Boolean(key) && Boolean(value)),
                )
              : undefined,
        }
      : undefined,
    modelOptions:
      providerOverride.modelOptions && Object.keys(providerOverride.modelOptions).length > 0
        ? providerOverride.modelOptions
        : undefined,
  };

  return normalized;
}

function normalizeCustomProviderConfig(
  providerId: string,
  config: OpenAiCompatibleProviderConfig | undefined,
): OpenAiCompatibleProviderConfig | undefined {
  if (!config) {
    return undefined;
  }

  const normalizedProviderId = normalizeProviderString(config.providerId) ?? providerId;
  const normalizedBaseUrl = normalizeProviderString(config.baseUrl);
  if (!normalizedProviderId || !normalizedBaseUrl) {
    return undefined;
  }

  return {
    providerId: normalizedProviderId,
    label: normalizeProviderString(config.label) ?? normalizedProviderId,
    baseUrl: normalizedBaseUrl,
    apiKeyRef: normalizeProviderString(config.apiKeyRef),
    modelAllowlist: config.modelAllowlist?.map((modelId) => modelId.trim()).filter(Boolean),
    headers:
      config.headers && Object.keys(config.headers).length > 0
        ? Object.fromEntries(
            Object.entries(config.headers)
              .map(([key, value]) => [key.trim(), value.trim()])
              .filter(([key, value]) => Boolean(key) && Boolean(value)),
          )
        : undefined,
    options: normalizeAiProviderOverride({ options: config.options })?.options,
    defaultModel: normalizeProviderString(config.defaultModel),
    models: config.models && Object.keys(config.models).length > 0 ? config.models : undefined,
    preset: config.preset,
  };
}

function createDefaultAiCustomProviders(): AiSettings["customProviders"] {
  return {
    lmstudio: {
      providerId: "lmstudio",
      label: "LM Studio",
      baseUrl: DEFAULT_LM_STUDIO_BASE_URL,
      preset: "lmstudio",
    },
  };
}

const DEFAULT_AI_SETTINGS: AiSettings = {
  smallModel: createAiModelRef("webllm", DEFAULT_WEBLLM_MODEL),
  enabledProviders: ["ollama", "webllm"],
  disabledProviders: ["gateway", "lmstudio"],
  providerOverrides: {
    ollama: {
      defaultModel: "llama3.2:3b",
      options: {
        baseUrl: DEFAULT_OLLAMA_BASE_URL,
        healthcheckPath: "/api/tags",
        loadPolicy: "on-select",
      },
    },
    webllm: {
      defaultModel: DEFAULT_WEBLLM_MODEL,
      options: {
        loadPolicy: "manual",
      },
    },
  },
  customProviders: createDefaultAiCustomProviders(),
  retryCount: 2,
  timeoutMs: DEFAULT_GATEWAY_TIMEOUT_MS,
  catalogMaxAgeHours: DEFAULT_AI_CATALOG_MAX_AGE_HOURS,
};

function normalizeAiSettings(storedAi: Partial<AiSettings> | undefined): AiSettings {
  return {
    smallModel: normalizeAiModelRef(storedAi?.smallModel) ?? DEFAULT_AI_SETTINGS.smallModel,
    enabledProviders: normalizeAiProviderIds(
      storedAi?.enabledProviders ?? DEFAULT_AI_SETTINGS.enabledProviders,
    ),
    disabledProviders: normalizeAiProviderIds(
      storedAi?.disabledProviders ?? DEFAULT_AI_SETTINGS.disabledProviders,
    ),
    providerOverrides: {
      ...DEFAULT_AI_SETTINGS.providerOverrides,
      ...Object.fromEntries(
        Object.entries(storedAi?.providerOverrides ?? {})
          .map(([providerId, providerOverride]) => [
            providerId,
            normalizeAiProviderOverride(providerOverride),
          ])
          .filter(([, providerOverride]) => Boolean(providerOverride)),
      ),
    },
    customProviders: {
      ...createDefaultAiCustomProviders(),
      ...Object.fromEntries(
        Object.entries(storedAi?.customProviders ?? {})
          .map(([providerId, config]) => [
            providerId,
            normalizeCustomProviderConfig(providerId, config),
          ])
          .filter(([, config]) => Boolean(config)),
      ),
    } as AiSettings["customProviders"],
    retryCount: storedAi?.retryCount ?? DEFAULT_AI_SETTINGS.retryCount,
    timeoutMs: storedAi?.timeoutMs ?? DEFAULT_AI_SETTINGS.timeoutMs,
    catalogMaxAgeHours: storedAi?.catalogMaxAgeHours ?? DEFAULT_AI_SETTINGS.catalogMaxAgeHours,
  };
}

export interface ExtensionSettings {
  ai: AiSettings;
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
  ollamaBaseUrl: string;
  preferredOllamaModel: string;
  ollamaAutoDetect: boolean;
  enableSiteRecipeCache: boolean;
  webllmEnabled: boolean;
  webllmAutoWarmup: boolean;
  preferredWebllmModel: string;
  startupMode: StartupMode;
  wasmNmtEnabled: boolean;
  wasmNmtAutoInitialize: boolean;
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

function syncDerivedProviderSettings(settings: ExtensionSettings): void {
  const ollamaConfig = getFallbackProviderConfig(settings.fallbackTranslation, "ollama");
  const webllmConfig = getFallbackProviderConfig(settings.fallbackTranslation, "webllm");
  const wasmNmtConfig = getFallbackProviderConfig(settings.fallbackTranslation, "wasm-nmt");

  settings.ollamaBaseUrl = ollamaConfig.baseUrl ?? DEFAULT_OLLAMA_BASE_URL;
  settings.preferredOllamaModel = ollamaConfig.model ?? "";
  settings.webllmEnabled = webllmConfig.enabled !== false;
  settings.webllmAutoWarmup = webllmConfig.loadPolicy === "eager";
  settings.preferredWebllmModel = webllmConfig.model ?? DEFAULT_WEBLLM_MODEL;
  settings.wasmNmtEnabled = wasmNmtConfig.enabled !== false;
  settings.wasmNmtAutoInitialize = wasmNmtConfig.loadPolicy === "eager";
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  ai: DEFAULT_AI_SETTINGS,
  themePreference: "system",
  sourceLanguage: appConfig.defaultSourceLanguage,
  defaultTargetLanguage: appConfig.defaultTargetLanguage,
  defaultMode: "balanced",
  nativeFirst: true,
  autoSwitchToDefaultLanguage: true,
  defaultPageBehavior: "unavailable-only",
  showFloatingSwitcher: true,
  disabledRecipeHosts: [],
  debug: false,
  debugEnabledActions: [],
  fallbackTranslation: DEFAULT_FALLBACK_TRANSLATION_SETTINGS,
  ollamaBaseUrl: DEFAULT_OLLAMA_BASE_URL,
  preferredOllamaModel: "",
  ollamaAutoDetect: true,
  enableSiteRecipeCache: true,
  webllmEnabled: true,
  webllmAutoWarmup: false,
  preferredWebllmModel: DEFAULT_WEBLLM_MODEL,
  startupMode: "auto",
  wasmNmtEnabled: true,
  wasmNmtAutoInitialize: false,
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

function normalizeSettings(
  storedSettings: Partial<ExtensionSettings> | undefined,
): ExtensionSettings {
  const merged = {
    ...DEFAULT_SETTINGS,
    ...storedSettings,
  } as ExtensionSettings;

  if (typeof merged.enableSiteRecipeCache === "boolean") {
    merged.recipeCacheEnabled = merged.enableSiteRecipeCache;
  }

  merged.themePreference = normalizeThemePreference(merged.themePreference);
  merged.debugEnabledActions = normalizeDebugActionIds(merged.debugEnabledActions);
  merged.ai = normalizeAiSettings(storedSettings?.ai);
  merged.fallbackTranslation = normalizeFallbackTranslationSettings(
    storedSettings?.fallbackTranslation,
  );
  syncDerivedProviderSettings(merged);

  return merged;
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
