import appConfig from "~/app.config";
import type {
  AiProviderOverride,
  AiSettings,
  OpenAiCompatibleProviderConfig,
} from "~/lib/ai/types";
import {
  createAiModelRef,
  normalizeAiModelRef,
  normalizeAiModelRefs,
  parseAiModelRef,
} from "~/lib/ai/model-ref";
import { normalizeDebugActionIds, type DebugActionId } from "~/lib/debug/actions";
import type { ExecutionProviderLoadPolicy } from "~/lib/execution-providers/types";
import { filterRuntimeProviderIds } from "~/lib/runtime/feature-flags";
import { STORAGE_KEYS } from "~/lib/storage/keys";
import { storageLocalGet, storageLocalSet } from "~/lib/storage/local";
import {
  getRegisteredTranslationProviders,
  listRegisteredTranslationProviderIds,
  normalizeRegisteredTranslationProviderId,
  type TranslationTransport,
  type TranslationProviderId,
} from "~/lib/translation/providers/base";

export type DefaultFallbackProvider = TranslationProviderId;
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

export interface ProviderSettingsEntry {
  enabled?: boolean;
  transport?: TranslationTransport;
  baseUrl?: string;
  model?: string;
  loadPolicy?: ExecutionProviderLoadPolicy;
  registryUrl?: string;
}

export type ProviderSettingsMap = Partial<Record<TranslationProviderId, ProviderSettingsEntry>>;

const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_LM_STUDIO_BASE_URL = "http://localhost:1234/v1";
const DEFAULT_GATEWAY_TIMEOUT_MS = 1_500;
const DEFAULT_WEBLLM_MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";
const DEFAULT_WASM_NMT_REGISTRY_URL = "https://bergamot.s3.amazonaws.com/models/index.json";
const DEFAULT_AI_CATALOG_MAX_AGE_HOURS = 24;
const MANAGED_PROVIDER_SETTINGS_DEFAULTS = {
  gateway: { enabled: false, transport: "http-api", baseUrl: "", model: "" },
  lmstudio: {
    enabled: false,
    transport: "http-api",
    baseUrl: "http://localhost:1234/v1",
    model: "",
  },
} as const;

function normalizeTranslationProviderId(
  providerId: string | undefined,
): TranslationProviderId | undefined {
  return normalizeRegisteredTranslationProviderId(providerId);
}

function normalizeThemePreference(value: string | undefined): ThemePreference {
  if (value === "light" || value === "dark") {
    return value;
  }

  return "system";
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
  // Legacy storage alias kept only for backward compatibility.
  // `preferredFallbackProvider` is the canonical setting used by runtime code.
  defaultFallbackProvider: DefaultFallbackProvider;
  preferredFallbackProvider: DefaultFallbackProvider;
  preferOllama: boolean;
  ollamaBaseUrl: string;
  preferredOllamaModel: string;
  ollamaAutoDetect: boolean;
  // Legacy storage alias kept only for backward compatibility.
  // `recipeCacheEnabled` is the canonical setting used by runtime code.
  enableSiteRecipeCache: boolean;
  webllmEnabled: boolean;
  webllmAutoWarmup: boolean;
  preferredWebllmModel: string;
  startupMode: StartupMode;
  wasmNmtEnabled: boolean;
  wasmNmtAutoInitialize: boolean;
  preferOfflineFallback: boolean;
  executionProviderOrder: TranslationProviderId[];
  executionProviderSettings: ProviderSettingsMap;
  providerPriorityOrder: TranslationProviderId[];
  providerSettings: ProviderSettingsMap;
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

const DEFAULT_AI_SETTINGS: AiSettings = {
  model: createAiModelRef("ollama", "llama3.2:3b"),
  smallModel: createAiModelRef("webllm", DEFAULT_WEBLLM_MODEL),
  fallbackModels: [createAiModelRef("webllm", DEFAULT_WEBLLM_MODEL)],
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
  customProviders: {},
  retryCount: 2,
  timeoutMs: DEFAULT_GATEWAY_TIMEOUT_MS,
  catalogMaxAgeHours: DEFAULT_AI_CATALOG_MAX_AGE_HOURS,
};

function dedupeProviderIds(providerIds: readonly TranslationProviderId[]): TranslationProviderId[] {
  return providerIds.filter(
    (providerId, index, collection) => collection.indexOf(providerId) === index,
  );
}

function normalizeTransportSelection(
  providerId: TranslationProviderId,
  transport: TranslationTransport | undefined,
): TranslationTransport | undefined {
  const provider = getRegisteredTranslationProviders().find(
    (candidate) => candidate.id === providerId,
  );
  if (!provider) {
    return undefined;
  }

  const supportedTransports = provider.meta.supportedTransports ?? [provider.meta.transport];
  if (transport && supportedTransports.includes(transport)) {
    return transport;
  }

  if (
    provider.meta.recommendedTransport &&
    supportedTransports.includes(provider.meta.recommendedTransport)
  ) {
    return provider.meta.recommendedTransport;
  }

  return supportedTransports[0] ?? provider.meta.transport;
}

function createDefaultProviderSettingsMap(): ProviderSettingsMap {
  const defaults: ProviderSettingsMap = {};

  for (const provider of getRegisteredTranslationProviders()) {
    defaults[provider.id] = {
      enabled: provider.meta.capabilities?.defaultEnabled !== false,
      transport: normalizeTransportSelection(provider.id, provider.meta.transport),
    };

    if (provider.id === "ollama") {
      defaults[provider.id] = {
        enabled: true,
        transport: "http-api",
        baseUrl: DEFAULT_OLLAMA_BASE_URL,
        model: "",
        loadPolicy: "on-select",
      };
      continue;
    }

    if (provider.id === "webllm") {
      defaults[provider.id] = {
        enabled: true,
        transport: "browser-direct",
        model: DEFAULT_WEBLLM_MODEL,
        loadPolicy: "manual",
      };
      continue;
    }

    if (provider.id === "wasm-nmt") {
      defaults[provider.id] = {
        enabled: true,
        transport: "local-runtime",
        loadPolicy: "on-select",
        registryUrl: DEFAULT_WASM_NMT_REGISTRY_URL,
      };
      continue;
    }

    if (provider.id === "gateway") {
      defaults[provider.id] = { ...MANAGED_PROVIDER_SETTINGS_DEFAULTS.gateway };
      continue;
    }

    if (provider.id === "lmstudio") {
      defaults[provider.id] = { ...MANAGED_PROVIDER_SETTINGS_DEFAULTS.lmstudio };
    }
  }

  return defaults;
}

const DEFAULT_PROVIDER_SETTINGS = createDefaultProviderSettingsMap();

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

function getLegacyProviderSettingsEntry(
  settings: Partial<ExtensionSettings>,
  providerId: TranslationProviderId,
): ProviderSettingsEntry | undefined {
  const executionEntry = settings.executionProviderSettings?.[providerId];
  const legacyEntry = settings.providerSettings?.[providerId];

  if (!executionEntry && !legacyEntry) {
    return undefined;
  }

  return {
    enabled:
      typeof legacyEntry?.enabled === "boolean" ? legacyEntry.enabled : executionEntry?.enabled,
    transport: legacyEntry?.transport ?? executionEntry?.transport,
    baseUrl:
      normalizeProviderString(legacyEntry?.baseUrl) ??
      normalizeProviderString(executionEntry?.baseUrl),
    model:
      normalizeProviderString(legacyEntry?.model) ?? normalizeProviderString(executionEntry?.model),
    loadPolicy: legacyEntry?.loadPolicy ?? executionEntry?.loadPolicy,
    registryUrl:
      normalizeProviderString(legacyEntry?.registryUrl) ??
      normalizeProviderString(executionEntry?.registryUrl),
  };
}

function getMergedLegacyProviderSettingsMap(
  settings: Partial<ExtensionSettings>,
): ProviderSettingsMap {
  return Object.fromEntries(
    listRegisteredTranslationProviderIds().map((providerId) => [
      providerId,
      getLegacyProviderSettingsEntry(settings, providerId),
    ]),
  ) as ProviderSettingsMap;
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

function createLegacyGatewayCustomProvider(
  settings: Partial<ExtensionSettings>,
  storedAi: Partial<AiSettings> | undefined,
): OpenAiCompatibleProviderConfig | undefined {
  const stored = storedAi?.customProviders?.gateway;
  if (stored) {
    return normalizeCustomProviderConfig("gateway", stored);
  }

  const providerSettings = getLegacyProviderSettingsEntry(settings, "gateway");
  const baseUrl = normalizeProviderString(providerSettings?.baseUrl);
  if (!baseUrl) {
    return undefined;
  }

  return {
    providerId: "gateway",
    label: "AI Gateway",
    baseUrl,
    defaultModel: normalizeProviderString(providerSettings?.model),
    preset: "gateway",
  };
}

function createLegacyLmStudioPreset(
  settings: Partial<ExtensionSettings>,
  storedAi: Partial<AiSettings> | undefined,
): OpenAiCompatibleProviderConfig {
  const stored = storedAi?.customProviders?.lmstudio;
  if (stored) {
    return (
      normalizeCustomProviderConfig("lmstudio", stored) ?? {
        providerId: "lmstudio",
        label: "LM Studio",
        baseUrl: DEFAULT_LM_STUDIO_BASE_URL,
        preset: "lmstudio",
      }
    );
  }

  const providerSettings = getLegacyProviderSettingsEntry(settings, "lmstudio");

  return {
    providerId: "lmstudio",
    label: "LM Studio",
    baseUrl: normalizeProviderString(providerSettings?.baseUrl) ?? DEFAULT_LM_STUDIO_BASE_URL,
    defaultModel: normalizeProviderString(providerSettings?.model),
    preset: "lmstudio",
  };
}

function getLegacyAiModelForProvider(
  providerId: string,
  settings: Partial<ExtensionSettings>,
): string | undefined {
  if (providerId === "ollama") {
    return normalizeProviderString(settings.preferredOllamaModel) ?? "llama3.2:3b";
  }

  if (providerId === "webllm") {
    return normalizeProviderString(settings.preferredWebllmModel) ?? DEFAULT_WEBLLM_MODEL;
  }

  const providerSettings = getLegacyProviderSettingsEntry(
    settings,
    providerId as TranslationProviderId,
  );
  return normalizeProviderString(providerSettings?.model);
}

function getLegacyEnabledAiProviders(settings: Partial<ExtensionSettings>): string[] {
  const providerSettings = getMergedLegacyProviderSettingsMap(settings);

  return normalizeAiProviderIds([
    providerSettings.ollama?.enabled !== false ? "ollama" : "",
    providerSettings.webllm?.enabled !== false ? "webllm" : "",
    providerSettings.gateway?.enabled ? "gateway" : "",
    providerSettings.lmstudio?.enabled ? "lmstudio" : "",
  ]);
}

function getLegacyDisabledAiProviders(settings: Partial<ExtensionSettings>): string[] {
  const enabledProviders = new Set(getLegacyEnabledAiProviders(settings));
  return normalizeAiProviderIds(["ollama", "webllm", "gateway", "lmstudio"]).filter(
    (providerId) => !enabledProviders.has(providerId),
  );
}

function resolveLegacyAiPrimaryModel(
  storedAi: Partial<AiSettings> | undefined,
  settings: Partial<ExtensionSettings>,
): AiSettings["model"] {
  const storedModel = normalizeAiModelRef(storedAi?.model);
  if (storedModel) {
    return storedModel;
  }

  const preferredProviderOrder = settings.providerPriorityOrder?.length
    ? settings.providerPriorityOrder
    : (settings.executionProviderOrder ?? DEFAULT_SETTINGS.executionProviderOrder);

  for (const providerId of preferredProviderOrder) {
    if (providerId === "wasm-nmt") {
      continue;
    }

    const modelId = getLegacyAiModelForProvider(providerId, settings);
    if (modelId) {
      return createAiModelRef(providerId, modelId);
    }
  }

  return DEFAULT_AI_SETTINGS.model;
}

function resolveLegacyAiFallbackModels(
  storedAi: Partial<AiSettings> | undefined,
  settings: Partial<ExtensionSettings>,
  primaryModel: AiSettings["model"],
): AiSettings["fallbackModels"] {
  const normalizedStored = normalizeAiModelRefs(storedAi?.fallbackModels ?? []);
  if (normalizedStored.length > 0) {
    return normalizedStored.filter((modelRef) => modelRef !== primaryModel);
  }

  const providerOrder = settings.providerPriorityOrder?.length
    ? settings.providerPriorityOrder
    : (settings.executionProviderOrder ?? DEFAULT_SETTINGS.executionProviderOrder);

  const fallbackModels = normalizeAiModelRefs(
    providerOrder.flatMap((providerId) => {
      if (providerId === "wasm-nmt") {
        return [];
      }

      const modelId = getLegacyAiModelForProvider(providerId, settings);
      return modelId ? [createAiModelRef(providerId, modelId)] : [];
    }),
  );

  return fallbackModels.filter((modelRef) => modelRef !== primaryModel);
}

function normalizeAiSettings(
  storedAi: Partial<AiSettings> | undefined,
  settings: Partial<ExtensionSettings>,
): AiSettings {
  const model = resolveLegacyAiPrimaryModel(storedAi, settings);
  const enabledProviders = normalizeAiProviderIds(
    storedAi?.enabledProviders?.length
      ? storedAi.enabledProviders
      : getLegacyEnabledAiProviders(settings),
  );
  const disabledProviders = normalizeAiProviderIds(
    storedAi?.disabledProviders?.length
      ? storedAi.disabledProviders
      : getLegacyDisabledAiProviders(settings),
  );
  const providerOverrides: Record<string, AiProviderOverride> = {
    ...DEFAULT_AI_SETTINGS.providerOverrides,
    ...Object.fromEntries(
      Object.entries(storedAi?.providerOverrides ?? {})
        .map(([providerId, providerOverride]) => [
          providerId,
          normalizeAiProviderOverride(providerOverride),
        ])
        .filter(([, providerOverride]) => Boolean(providerOverride)),
    ),
    ollama: {
      ...DEFAULT_AI_SETTINGS.providerOverrides.ollama,
      defaultModel: getLegacyAiModelForProvider("ollama", settings) ?? "llama3.2:3b",
      options: {
        ...DEFAULT_AI_SETTINGS.providerOverrides.ollama?.options,
        baseUrl:
          normalizeProviderString(settings.ollamaBaseUrl) ??
          settings.executionProviderSettings?.ollama?.baseUrl ??
          DEFAULT_OLLAMA_BASE_URL,
      },
    },
    webllm: {
      ...DEFAULT_AI_SETTINGS.providerOverrides.webllm,
      defaultModel: getLegacyAiModelForProvider("webllm", settings) ?? DEFAULT_WEBLLM_MODEL,
      options: {
        ...DEFAULT_AI_SETTINGS.providerOverrides.webllm?.options,
        loadPolicy: settings.webllmAutoWarmup
          ? "eager"
          : (DEFAULT_AI_SETTINGS.providerOverrides.webllm?.options?.loadPolicy ?? "manual"),
      },
    },
  };

  const customProviders = Object.fromEntries(
    Object.entries({
      ...storedAi?.customProviders,
      gateway: createLegacyGatewayCustomProvider(settings, storedAi),
      lmstudio: createLegacyLmStudioPreset(settings, storedAi),
    })
      .map(([providerId, config]) => [
        providerId,
        normalizeCustomProviderConfig(providerId, config),
      ])
      .filter(([, config]) => Boolean(config)),
  ) as AiSettings["customProviders"];

  return {
    model,
    smallModel:
      normalizeAiModelRef(storedAi?.smallModel) ??
      createAiModelRef(
        "webllm",
        getLegacyAiModelForProvider("webllm", settings) ?? DEFAULT_WEBLLM_MODEL,
      ),
    fallbackModels: resolveLegacyAiFallbackModels(storedAi, settings, model),
    enabledProviders,
    disabledProviders,
    providerOverrides,
    customProviders,
    retryCount: storedAi?.retryCount ?? settings.maxRetry ?? DEFAULT_AI_SETTINGS.retryCount,
    timeoutMs: storedAi?.timeoutMs ?? DEFAULT_AI_SETTINGS.timeoutMs,
    catalogMaxAgeHours: storedAi?.catalogMaxAgeHours ?? DEFAULT_AI_SETTINGS.catalogMaxAgeHours,
  };
}

function syncLegacyAiAliases(settings: ExtensionSettings): void {
  const primaryModel = parseAiModelRef(settings.ai.model);
  const smallModel = parseAiModelRef(settings.ai.smallModel);
  const enabledAiProviders = new Set(settings.ai.enabledProviders);

  if (primaryModel?.providerId === "ollama") {
    settings.preferredOllamaModel = primaryModel.modelId;
  } else {
    settings.preferredOllamaModel =
      settings.ai.providerOverrides.ollama?.defaultModel ?? settings.preferredOllamaModel;
  }

  settings.preferredWebllmModel =
    smallModel?.providerId === "webllm"
      ? smallModel.modelId
      : (settings.ai.providerOverrides.webllm?.defaultModel ?? settings.preferredWebllmModel);

  settings.ollamaBaseUrl =
    settings.ai.providerOverrides.ollama?.options?.baseUrl ?? settings.ollamaBaseUrl;
  settings.webllmEnabled = enabledAiProviders.has("webllm");
  settings.preferOllama = primaryModel?.providerId === "ollama";

  const legacyGateway = settings.ai.customProviders.gateway;
  const legacyLmstudio = settings.ai.customProviders.lmstudio;
  settings.executionProviderSettings = {
    ...settings.executionProviderSettings,
    ollama: {
      ...settings.executionProviderSettings.ollama,
      baseUrl: settings.ai.providerOverrides.ollama?.options?.baseUrl ?? settings.ollamaBaseUrl,
      model: settings.ai.providerOverrides.ollama?.defaultModel ?? settings.preferredOllamaModel,
      enabled: enabledAiProviders.has("ollama"),
    },
    webllm: {
      ...settings.executionProviderSettings.webllm,
      model: settings.preferredWebllmModel,
      enabled: enabledAiProviders.has("webllm"),
      loadPolicy: settings.ai.providerOverrides.webllm?.options?.loadPolicy ?? "manual",
    },
    gateway: {
      ...settings.executionProviderSettings.gateway,
      baseUrl: legacyGateway?.baseUrl ?? "",
      model: legacyGateway?.defaultModel ?? "",
      enabled: enabledAiProviders.has("gateway"),
    },
    lmstudio: {
      ...settings.executionProviderSettings.lmstudio,
      baseUrl: legacyLmstudio?.baseUrl ?? DEFAULT_LM_STUDIO_BASE_URL,
      model: legacyLmstudio?.defaultModel ?? "",
      enabled: enabledAiProviders.has("lmstudio"),
    },
  };
  settings.providerSettings = settings.executionProviderSettings;
}

function syncLegacyProviderAliases(settings: ExtensionSettings): void {
  const providerSettings = settings.executionProviderSettings ?? settings.providerSettings;
  const providerOrder = settings.executionProviderOrder ?? settings.providerPriorityOrder;

  settings.ollamaBaseUrl = providerSettings.ollama?.baseUrl ?? DEFAULT_SETTINGS.ollamaBaseUrl;
  settings.preferredOllamaModel = providerSettings.ollama?.model ?? "";
  settings.webllmEnabled = providerSettings.webllm?.enabled ?? DEFAULT_SETTINGS.webllmEnabled;
  settings.preferredWebllmModel =
    providerSettings.webllm?.model ?? DEFAULT_SETTINGS.preferredWebllmModel;
  settings.wasmNmtEnabled =
    providerSettings["wasm-nmt"]?.enabled ?? DEFAULT_SETTINGS.wasmNmtEnabled;
  settings.webllmAutoWarmup = providerSettings.webllm?.loadPolicy === "eager";
  settings.wasmNmtAutoInitialize = providerSettings["wasm-nmt"]?.loadPolicy === "eager";
  settings.preferredFallbackProvider =
    providerOrder[0] ?? DEFAULT_SETTINGS.preferredFallbackProvider;
  settings.defaultFallbackProvider = settings.preferredFallbackProvider;
  settings.preferOllama = settings.preferredFallbackProvider === "ollama";
  settings.preferOfflineFallback = settings.preferredFallbackProvider === "wasm-nmt";
  settings.providerSettings = providerSettings;
  settings.providerPriorityOrder = providerOrder;
}

function normalizeProviderSettings(
  storedProviderSettings: ProviderSettingsMap | undefined,
  settings: Partial<ExtensionSettings>,
): ProviderSettingsMap {
  const normalized: ProviderSettingsMap = {};

  for (const providerId of filterRuntimeProviderIds(listRegisteredTranslationProviderIds())) {
    const defaults = DEFAULT_PROVIDER_SETTINGS[providerId] ?? {};
    const stored = storedProviderSettings?.[providerId] ?? {};
    const enabledFallback = defaults.enabled ?? true;
    const resolved: ProviderSettingsEntry = {
      enabled:
        typeof stored.enabled === "boolean"
          ? stored.enabled
          : providerId === "webllm"
            ? (settings.webllmEnabled ?? enabledFallback)
            : providerId === "wasm-nmt"
              ? (settings.wasmNmtEnabled ?? enabledFallback)
              : enabledFallback,
      transport: normalizeTransportSelection(providerId, stored.transport ?? defaults.transport),
      baseUrl: normalizeProviderString(stored.baseUrl),
      model: normalizeProviderString(stored.model),
      loadPolicy: stored.loadPolicy ?? defaults.loadPolicy,
      registryUrl: normalizeProviderString(stored.registryUrl) ?? defaults.registryUrl,
    };

    if (providerId === "ollama") {
      resolved.enabled = typeof stored.enabled === "boolean" ? stored.enabled : true;
      resolved.transport = "http-api";
      resolved.baseUrl =
        normalizeProviderString(stored.baseUrl) ??
        normalizeProviderString(settings.ollamaBaseUrl) ??
        DEFAULT_OLLAMA_BASE_URL;
      resolved.model =
        normalizeProviderString(stored.model) ??
        normalizeProviderString(settings.preferredOllamaModel) ??
        "";
      resolved.loadPolicy = stored.loadPolicy ?? defaults.loadPolicy ?? "on-select";
    }

    if (providerId === "webllm") {
      resolved.transport = "browser-direct";
      resolved.model =
        normalizeProviderString(stored.model) ??
        normalizeProviderString(settings.preferredWebllmModel) ??
        DEFAULT_WEBLLM_MODEL;
      resolved.loadPolicy =
        stored.loadPolicy ??
        (settings.webllmAutoWarmup ? "eager" : (defaults.loadPolicy ?? "manual"));
    }

    if (providerId === "wasm-nmt") {
      resolved.transport = "local-runtime";
      resolved.loadPolicy =
        stored.loadPolicy ??
        (settings.wasmNmtAutoInitialize ? "eager" : (defaults.loadPolicy ?? "on-select"));
      resolved.registryUrl =
        normalizeProviderString(stored.registryUrl) ??
        defaults.registryUrl ??
        DEFAULT_WASM_NMT_REGISTRY_URL;
    }

    if (providerId === "gateway") {
      resolved.enabled = typeof stored.enabled === "boolean" ? stored.enabled : false;
      resolved.transport = "http-api";
      resolved.baseUrl = normalizeProviderString(stored.baseUrl) ?? "";
      resolved.model = normalizeProviderString(stored.model) ?? "";
    }

    if (providerId === "lmstudio") {
      resolved.enabled = typeof stored.enabled === "boolean" ? stored.enabled : false;
      resolved.transport = "http-api";
      resolved.baseUrl = normalizeProviderString(stored.baseUrl) ?? DEFAULT_LM_STUDIO_BASE_URL;
      resolved.model = normalizeProviderString(stored.model) ?? "";
    }

    normalized[providerId] = resolved;
  }

  return normalized;
}

function getEnabledProviderIds(providerSettings: ProviderSettingsMap): TranslationProviderId[] {
  return filterRuntimeProviderIds(listRegisteredTranslationProviderIds()).filter(
    (providerId) => providerSettings[providerId]?.enabled !== false,
  );
}

function normalizeProviderPriorityOrder(
  order: TranslationProviderId[] | undefined,
  providerSettings: ProviderSettingsMap,
): TranslationProviderId[] {
  const enabledProviderIds = getEnabledProviderIds(providerSettings);
  const requestedOrder = dedupeProviderIds(
    order
      ?.map((providerId) => normalizeTranslationProviderId(providerId))
      .filter((providerId): providerId is TranslationProviderId => Boolean(providerId)) ?? [],
  );
  const defaultOrder = filterRuntimeProviderIds(listRegisteredTranslationProviderIds());
  const normalizedOrder = dedupeProviderIds([...requestedOrder, ...defaultOrder]).filter(
    (providerId) => enabledProviderIds.includes(providerId),
  );

  return normalizedOrder.length > 0
    ? normalizedOrder
    : defaultOrder.filter((providerId) => enabledProviderIds.includes(providerId));
}

function normalizePreferredFallbackProvider(
  preferredFallbackProvider: string | undefined,
  providerPriorityOrder: TranslationProviderId[],
): TranslationProviderId {
  const normalizedProviderId = normalizeTranslationProviderId(preferredFallbackProvider);
  if (normalizedProviderId && providerPriorityOrder.includes(normalizedProviderId)) {
    return normalizedProviderId;
  }

  return providerPriorityOrder[0] ?? DEFAULT_SETTINGS.defaultFallbackProvider;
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
  defaultFallbackProvider: "ollama",
  preferredFallbackProvider: "ollama",
  preferOllama: true,
  ollamaBaseUrl: DEFAULT_OLLAMA_BASE_URL,
  preferredOllamaModel: "",
  ollamaAutoDetect: true,
  enableSiteRecipeCache: true,
  webllmEnabled: true,
  webllmAutoWarmup: false,
  preferredWebllmModel: DEFAULT_WEBLLM_MODEL,
  startupMode: "auto",
  wasmNmtEnabled: true,
  wasmNmtAutoInitialize: true,
  preferOfflineFallback: false,
  executionProviderOrder: filterRuntimeProviderIds(listRegisteredTranslationProviderIds()),
  executionProviderSettings: DEFAULT_PROVIDER_SETTINGS,
  providerPriorityOrder: filterRuntimeProviderIds(listRegisteredTranslationProviderIds()),
  providerSettings: DEFAULT_PROVIDER_SETTINGS,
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
  };

  if (typeof merged.enableSiteRecipeCache === "boolean") {
    merged.recipeCacheEnabled = merged.enableSiteRecipeCache;
  }

  merged.themePreference = normalizeThemePreference(merged.themePreference);
  merged.debugEnabledActions = normalizeDebugActionIds(merged.debugEnabledActions);
  merged.ai = normalizeAiSettings(storedSettings?.ai, merged);

  merged.executionProviderSettings = normalizeProviderSettings(
    storedSettings?.executionProviderSettings ?? storedSettings?.providerSettings,
    merged,
  );
  merged.providerSettings = merged.executionProviderSettings;
  syncLegacyProviderAliases(merged as ExtensionSettings);
  syncLegacyAiAliases(merged as ExtensionSettings);

  merged.executionProviderOrder = normalizeProviderPriorityOrder(
    storedSettings?.executionProviderOrder ??
      storedSettings?.providerPriorityOrder ??
      merged.executionProviderOrder,
    merged.executionProviderSettings,
  );
  merged.providerPriorityOrder = merged.executionProviderOrder;
  merged.defaultFallbackProvider = normalizePreferredFallbackProvider(
    storedSettings?.defaultFallbackProvider ?? merged.defaultFallbackProvider,
    merged.executionProviderOrder,
  );
  merged.preferredFallbackProvider = normalizePreferredFallbackProvider(
    storedSettings?.preferredFallbackProvider ?? merged.preferredFallbackProvider,
    merged.executionProviderOrder,
  );

  return merged as ExtensionSettings;
}

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await storageLocalGet<ExtensionSettings>(STORAGE_KEYS.settings);
  return normalizeSettings(stored[STORAGE_KEYS.settings] as Partial<ExtensionSettings> | undefined);
}

export async function updateSettings(
  patch: Partial<Omit<ExtensionSettings, "ai">> & { ai?: Partial<AiSettings> },
): Promise<ExtensionSettings> {
  const currentSettings = await getSettings();
  const normalizedPatch: Partial<Omit<ExtensionSettings, "ai">> = {
    ...patch,
  };
  if (patch.providerSettings && !patch.executionProviderSettings) {
    normalizedPatch.executionProviderSettings = patch.providerSettings;
  }
  if (patch.providerPriorityOrder && !patch.executionProviderOrder) {
    normalizedPatch.executionProviderOrder = patch.providerPriorityOrder;
  }

  const nextSettings = normalizeSettings({
    ...currentSettings,
    ...normalizedPatch,
    ai: patch.ai
      ? {
          ...currentSettings.ai,
          ...patch.ai,
        }
      : currentSettings.ai,
  });

  await storageLocalSet({
    [STORAGE_KEYS.settings]: nextSettings,
  });

  return nextSettings;
}

export function getProviderSettingsEntry(
  settings: ExtensionSettings,
  providerId: TranslationProviderId,
): ProviderSettingsEntry {
  return {
    ...DEFAULT_PROVIDER_SETTINGS[providerId],
    ...settings.executionProviderSettings[providerId],
  };
}

export function getEnabledProviderPriorityOrder(
  settings: ExtensionSettings,
): TranslationProviderId[] {
  return normalizeProviderPriorityOrder(
    settings.executionProviderOrder,
    settings.executionProviderSettings,
  );
}

export function getPreferredExecutionProviderId(
  settings: Pick<ExtensionSettings, "executionProviderOrder">,
): TranslationProviderId {
  return (
    settings.executionProviderOrder[0] ?? DEFAULT_SETTINGS.executionProviderOrder[0] ?? "ollama"
  );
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

export async function setPreferredFallbackProvider(
  preferredFallbackProvider: DefaultFallbackProvider,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    preferredFallbackProvider,
    defaultFallbackProvider: preferredFallbackProvider,
    executionProviderOrder: dedupeProviderIds([
      preferredFallbackProvider,
      ...settings.executionProviderOrder.filter(
        (providerId) => providerId !== preferredFallbackProvider,
      ),
    ]),
  });
}

export async function setPreferOllama(preferOllama: boolean): Promise<ExtensionSettings> {
  if (!preferOllama) {
    return updateSettings({ preferOllama });
  }

  return setPreferredFallbackProvider("ollama");
}

export async function setOllamaBaseUrl(ollamaBaseUrl: string): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    ollamaBaseUrl,
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      ollama: {
        ...getProviderSettingsEntry(settings, "ollama"),
        baseUrl: normalizeProviderString(ollamaBaseUrl) ?? DEFAULT_OLLAMA_BASE_URL,
      },
    },
  });
}

export async function setPreferredOllamaModel(
  preferredOllamaModel: string,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    preferredOllamaModel,
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      ollama: {
        ...getProviderSettingsEntry(settings, "ollama"),
        model: normalizeProviderString(preferredOllamaModel) ?? "",
      },
    },
  });
}

export async function setOllamaAutoDetect(ollamaAutoDetect: boolean): Promise<ExtensionSettings> {
  return updateSettings({ ollamaAutoDetect });
}

export async function setWebllmEnabled(webllmEnabled: boolean): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    webllmEnabled,
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      webllm: {
        ...getProviderSettingsEntry(settings, "webllm"),
        enabled: webllmEnabled,
      },
    },
  });
}

export async function setWebllmAutoWarmup(webllmAutoWarmup: boolean): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    webllmAutoWarmup,
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      webllm: {
        ...getProviderSettingsEntry(settings, "webllm"),
        loadPolicy: webllmAutoWarmup ? "eager" : "manual",
      },
    },
  });
}

export async function setPreferredWebllmModel(
  preferredWebllmModel: string,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    preferredWebllmModel,
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      webllm: {
        ...getProviderSettingsEntry(settings, "webllm"),
        model: normalizeProviderString(preferredWebllmModel) ?? DEFAULT_WEBLLM_MODEL,
      },
    },
  });
}

export async function setStartupMode(startupMode: StartupMode): Promise<ExtensionSettings> {
  return updateSettings({ startupMode });
}

export async function setWasmNmtEnabled(wasmNmtEnabled: boolean): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    wasmNmtEnabled,
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      "wasm-nmt": {
        ...getProviderSettingsEntry(settings, "wasm-nmt"),
        enabled: wasmNmtEnabled,
      },
    },
  });
}

export async function setWasmNmtAutoInitialize(
  wasmNmtAutoInitialize: boolean,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    wasmNmtAutoInitialize,
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      "wasm-nmt": {
        ...getProviderSettingsEntry(settings, "wasm-nmt"),
        loadPolicy: wasmNmtAutoInitialize ? "eager" : "on-select",
      },
    },
  });
}

export async function setPreferOfflineFallback(
  preferOfflineFallback: boolean,
): Promise<ExtensionSettings> {
  if (!preferOfflineFallback) {
    return updateSettings({ preferOfflineFallback });
  }

  return setPreferredFallbackProvider("wasm-nmt");
}

export async function setProviderPriorityOrder(
  providerPriorityOrder: TranslationProviderId[],
): Promise<ExtensionSettings> {
  return updateSettings({
    executionProviderOrder: providerPriorityOrder,
    providerPriorityOrder,
  });
}

export async function setProviderEnabled(
  providerId: TranslationProviderId,
  enabled: boolean,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  const nextProviderSettings: ProviderSettingsMap = {
    ...settings.executionProviderSettings,
    [providerId]: {
      ...getProviderSettingsEntry(settings, providerId),
      enabled,
    },
  };
  const nextPriorityOrder = enabled
    ? dedupeProviderIds([...settings.executionProviderOrder, providerId])
    : settings.executionProviderOrder.filter((candidate) => candidate !== providerId);

  const patch: Partial<ExtensionSettings> = {
    executionProviderSettings: nextProviderSettings,
    executionProviderOrder: nextPriorityOrder,
  };

  if (providerId === "webllm") {
    patch.webllmEnabled = enabled;
  } else if (providerId === "wasm-nmt") {
    patch.wasmNmtEnabled = enabled;
  }

  return updateSettings(patch);
}

export async function setProviderTransport(
  providerId: TranslationProviderId,
  transport: TranslationTransport,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  return updateSettings({
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      [providerId]: {
        ...getProviderSettingsEntry(settings, providerId),
        transport: normalizeTransportSelection(providerId, transport),
      },
    },
  });
}

export async function setProviderBaseUrl(
  providerId: TranslationProviderId,
  baseUrl: string,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  const normalizedBaseUrl = normalizeProviderString(baseUrl);
  const patch: Partial<ExtensionSettings> = {
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      [providerId]: {
        ...getProviderSettingsEntry(settings, providerId),
        baseUrl: normalizedBaseUrl,
      },
    },
  };

  if (providerId === "ollama") {
    patch.ollamaBaseUrl = normalizedBaseUrl ?? DEFAULT_OLLAMA_BASE_URL;
  }

  return updateSettings(patch);
}

export async function setProviderModel(
  providerId: TranslationProviderId,
  model: string,
): Promise<ExtensionSettings> {
  const settings = await getSettings();
  const normalizedModel = normalizeProviderString(model);
  const patch: Partial<ExtensionSettings> = {
    executionProviderSettings: {
      ...settings.executionProviderSettings,
      [providerId]: {
        ...getProviderSettingsEntry(settings, providerId),
        model: normalizedModel,
      },
    },
  };

  if (providerId === "ollama") {
    patch.preferredOllamaModel = normalizedModel ?? "";
  } else if (providerId === "webllm") {
    patch.preferredWebllmModel = normalizedModel ?? DEFAULT_WEBLLM_MODEL;
  }

  return updateSettings(patch);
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
  } as Partial<ExtensionSettings>);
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

export async function setAiModel(model: string): Promise<ExtensionSettings> {
  const normalizedModel = normalizeAiModelRef(model) ?? DEFAULT_AI_SETTINGS.model;
  return updateSettings({
    ai: {
      model: normalizedModel,
    },
  });
}

export async function setAiSmallModel(smallModel?: string): Promise<ExtensionSettings> {
  return updateSettings({
    ai: {
      smallModel: normalizeAiModelRef(smallModel),
    },
  });
}

export async function setAiFallbackModels(fallbackModels: string[]): Promise<ExtensionSettings> {
  return updateSettings({
    ai: {
      fallbackModels: normalizeAiModelRefs(fallbackModels),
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
