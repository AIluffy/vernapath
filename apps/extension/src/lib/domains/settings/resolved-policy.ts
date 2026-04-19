import type {
  AiProviderOverride,
  AiSettings,
  OpenAiCompatibleProviderConfig,
} from "~/lib/domains/ai/types";
import { createAiModelRef, normalizeAiModelRef } from "~/lib/domains/ai/model-ref";
import {
  DEFAULT_FALLBACK_TRANSLATION_SETTINGS,
  getFallbackProviderConfig,
  getFallbackProviderPriority,
  type FallbackTranslationMode,
} from "~/lib/domains/translation/selection";
import {
  DEFAULT_LM_STUDIO_BASE_URL,
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_WEBLLM_MODEL,
} from "~/lib/domains/translation/provider-definitions";
import type {
  TranslationProviderId,
  TranslationTransport,
} from "~/lib/domains/translation/providers/base";
import type {
  ExtensionSettingsShape,
  ProviderRuntimeSettings,
  SystemTuning,
  UserSettings,
} from "./types";

const DEFAULT_GATEWAY_TIMEOUT_MS = 1_500;
const DEFAULT_AI_CATALOG_MAX_AGE_HOURS = 24;

export function normalizeProviderString(value: string | undefined): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
}

export function normalizeAiProviderIds(providerIds: readonly string[] | undefined): string[] {
  return (
    providerIds?.filter(
      (providerId, index, collection) =>
        Boolean(providerId?.trim()) && collection.indexOf(providerId) === index,
    ) ?? []
  );
}

export function normalizeAiProviderOverride(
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

export function normalizeCustomProviderConfig(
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

export const DEFAULT_AI_SETTINGS: AiSettings = {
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

export const DEFAULT_PROVIDER_RUNTIME_SETTINGS: ProviderRuntimeSettings = {
  ai: DEFAULT_AI_SETTINGS,
  ollamaBaseUrl: DEFAULT_OLLAMA_BASE_URL,
  preferredOllamaModel: "",
  ollamaAutoDetect: true,
  webllmEnabled: true,
  webllmAutoWarmup: false,
  preferredWebllmModel: DEFAULT_WEBLLM_MODEL,
  wasmNmtEnabled: true,
  wasmNmtAutoInitialize: false,
};

export function normalizeProviderRuntimeSettings(
  storedSettings: Partial<ProviderRuntimeSettings> | undefined,
): ProviderRuntimeSettings {
  return {
    ...DEFAULT_PROVIDER_RUNTIME_SETTINGS,
    ...storedSettings,
    ai: normalizeAiSettings(storedSettings?.ai),
  };
}

export function syncLegacyProviderRuntimeFields(
  settings: ProviderRuntimeSettings & Pick<UserSettings, "fallbackTranslation">,
): ProviderRuntimeSettings {
  const ollamaConfig = getFallbackProviderConfig(settings.fallbackTranslation, "ollama");
  const webllmConfig = getFallbackProviderConfig(settings.fallbackTranslation, "webllm");
  const wasmNmtConfig = getFallbackProviderConfig(settings.fallbackTranslation, "wasm-nmt");

  return {
    ...settings,
    ollamaBaseUrl: ollamaConfig.baseUrl ?? DEFAULT_OLLAMA_BASE_URL,
    preferredOllamaModel: ollamaConfig.model ?? "",
    webllmEnabled: webllmConfig.enabled !== false,
    webllmAutoWarmup: webllmConfig.loadPolicy === "eager",
    preferredWebllmModel: webllmConfig.model ?? DEFAULT_WEBLLM_MODEL,
    wasmNmtEnabled: wasmNmtConfig.enabled !== false,
    wasmNmtAutoInitialize: wasmNmtConfig.loadPolicy === "eager",
  };
}

export interface ResolvedRuntimePolicy {
  nativeLanguage: {
    sourceLanguage: string;
    defaultTargetLanguage: string;
    nativeFirst: boolean;
    autoSwitchToDefaultLanguage: boolean;
    defaultPageBehavior: UserSettings["defaultPageBehavior"];
    showFloatingSwitcher: boolean;
    detectionStrictness: SystemTuning["detectionStrictness"];
    localeNormalizationStrategy: SystemTuning["localeNormalizationStrategy"];
  };
  translation: {
    fallbackMode: FallbackTranslationMode;
    selectedProviderId: TranslationProviderId;
    selectedModel?: string;
    providerPriority: TranslationProviderId[];
    llmRecipeAssistEnabled: boolean;
    minConfidenceForSkippingLlm: number;
    recipeCacheEnabled: boolean;
    recipeCacheTtlHours: number;
    autoVerify: boolean;
    autoFallback: boolean;
    qualityStrategy: SystemTuning["qualityStrategy"];
    maxRetry: number;
    allowRecipeAutoPromote: boolean;
    disabledRecipeHosts: string[];
  };
  diagnostics: {
    debug: boolean;
    debugEnabledActions: UserSettings["debugEnabledActions"];
    diagnosticsEnabled: boolean;
    performanceTracingEnabled: boolean;
    cacheEnabled: boolean;
    translationCacheEnabled: boolean;
    maxRecentLogs: number;
    maxCacheEntries: number;
  };
  providerRuntime: {
    startupMode: SystemTuning["startupMode"];
    ollamaHealthCheckIntervalMinutes: number;
    ai: AiSettings;
    fallbackProviderConfigs: typeof DEFAULT_FALLBACK_TRANSLATION_SETTINGS.providerConfigs;
    ollama: {
      baseUrl: string;
      preferredModel: string;
      autoDetect: boolean;
      transport?: TranslationTransport;
    };
    webllm: {
      enabled: boolean;
      autoWarmup: boolean;
      preferredModel: string;
      transport?: TranslationTransport;
    };
    wasmNmt: {
      enabled: boolean;
      autoInitialize: boolean;
      transport?: TranslationTransport;
    };
  };
  user: {
    themePreference: UserSettings["themePreference"];
    defaultMode: UserSettings["defaultMode"];
    sourceLanguage: string;
    defaultTargetLanguage: string;
  };
}

export function resolveRuntimePolicy(settings: ExtensionSettingsShape): ResolvedRuntimePolicy {
  const ollamaConfig = getFallbackProviderConfig(settings.fallbackTranslation, "ollama");
  const webllmConfig = getFallbackProviderConfig(settings.fallbackTranslation, "webllm");
  const wasmNmtConfig = getFallbackProviderConfig(settings.fallbackTranslation, "wasm-nmt");

  return {
    nativeLanguage: {
      sourceLanguage: settings.sourceLanguage,
      defaultTargetLanguage: settings.defaultTargetLanguage,
      nativeFirst: settings.nativeFirst,
      autoSwitchToDefaultLanguage: settings.autoSwitchToDefaultLanguage,
      defaultPageBehavior: settings.defaultPageBehavior,
      showFloatingSwitcher: settings.showFloatingSwitcher,
      detectionStrictness: settings.detectionStrictness,
      localeNormalizationStrategy: settings.localeNormalizationStrategy,
    },
    translation: {
      fallbackMode: settings.fallbackTranslation.mode,
      selectedProviderId: settings.fallbackTranslation.selection.selectedProviderId,
      selectedModel: settings.fallbackTranslation.selection.selectedModel,
      providerPriority: getFallbackProviderPriority(settings.fallbackTranslation),
      llmRecipeAssistEnabled: settings.llmRecipeAssistEnabled,
      minConfidenceForSkippingLlm: settings.minConfidenceForSkippingLlm,
      recipeCacheEnabled: settings.recipeCacheEnabled,
      recipeCacheTtlHours: settings.recipeCacheTtlHours,
      autoVerify: settings.autoVerify,
      autoFallback: settings.autoFallback,
      qualityStrategy: settings.qualityStrategy,
      maxRetry: settings.maxRetry,
      allowRecipeAutoPromote: settings.allowRecipeAutoPromote,
      disabledRecipeHosts: settings.disabledRecipeHosts,
    },
    diagnostics: {
      debug: settings.debug,
      debugEnabledActions: settings.debugEnabledActions,
      diagnosticsEnabled: settings.diagnosticsEnabled,
      performanceTracingEnabled: settings.performanceTracingEnabled,
      cacheEnabled: settings.cacheEnabled,
      translationCacheEnabled: settings.translationCacheEnabled,
      maxRecentLogs: settings.maxRecentLogs,
      maxCacheEntries: settings.maxCacheEntries,
    },
    providerRuntime: {
      startupMode: settings.startupMode,
      ollamaHealthCheckIntervalMinutes: settings.ollamaHealthCheckIntervalMinutes,
      ai: settings.ai,
      fallbackProviderConfigs: settings.fallbackTranslation.providerConfigs,
      ollama: {
        baseUrl: settings.ollamaBaseUrl,
        preferredModel: settings.preferredOllamaModel,
        autoDetect: settings.ollamaAutoDetect,
        transport: ollamaConfig.transport,
      },
      webllm: {
        enabled: settings.webllmEnabled,
        autoWarmup: settings.webllmAutoWarmup,
        preferredModel: settings.preferredWebllmModel,
        transport: webllmConfig.transport,
      },
      wasmNmt: {
        enabled: settings.wasmNmtEnabled,
        autoInitialize: settings.wasmNmtAutoInitialize,
        transport: wasmNmtConfig.transport,
      },
    },
    user: {
      themePreference: settings.themePreference,
      defaultMode: settings.defaultMode,
      sourceLanguage: settings.sourceLanguage,
      defaultTargetLanguage: settings.defaultTargetLanguage,
    },
  };
}
