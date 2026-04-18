import appConfig from "~/app.config";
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
const DEFAULT_WEBLLM_MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";
const DEFAULT_WASM_NMT_REGISTRY_URL = "https://bergamot.s3.amazonaws.com/models/index.json";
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

  merged.executionProviderSettings = normalizeProviderSettings(
    storedSettings?.executionProviderSettings ?? storedSettings?.providerSettings,
    merged,
  );
  merged.providerSettings = merged.executionProviderSettings;
  syncLegacyProviderAliases(merged as ExtensionSettings);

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
  patch: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const normalizedPatch: Partial<ExtensionSettings> = {
    ...patch,
  };
  if (patch.providerSettings && !patch.executionProviderSettings) {
    normalizedPatch.executionProviderSettings = patch.providerSettings;
  }
  if (patch.providerPriorityOrder && !patch.executionProviderOrder) {
    normalizedPatch.executionProviderOrder = patch.providerPriorityOrder;
  }

  const nextSettings = normalizeSettings({
    ...(await getSettings()),
    ...normalizedPatch,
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
