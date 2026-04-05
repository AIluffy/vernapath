import { normalizeAiProviderId } from "~/lib/ai/capabilities";
import appConfig from "~/app.config";
import { normalizeDebugActionIds, type DebugActionId } from "~/lib/debug/actions";
import { filterRuntimeProviderIds, isRuntimeProviderEnabled } from "~/lib/runtime/feature-flags";
import { STORAGE_KEYS } from "~/lib/storage/keys";
import { storageLocalGet, storageLocalSet } from "~/lib/storage/local";
import type { TranslationProviderId } from "~/lib/translation/providers/base";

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

function normalizeTranslationProviderId(
  providerId: string | undefined,
): TranslationProviderId | undefined {
  if (!providerId) {
    return undefined;
  }

  if (providerId === "wasm-nmt") {
    return "wasm-nmt";
  }

  return normalizeAiProviderId(providerId) ?? undefined;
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
  providerPriorityOrder: TranslationProviderId[];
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
  ollamaBaseUrl: "http://127.0.0.1:11434",
  preferredOllamaModel: "",
  ollamaAutoDetect: true,
  enableSiteRecipeCache: true,
  webllmEnabled: true,
  webllmAutoWarmup: false,
  preferredWebllmModel: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
  startupMode: "auto",
  wasmNmtEnabled: true,
  wasmNmtAutoInitialize: true,
  preferOfflineFallback: false,
  providerPriorityOrder: ["ollama", "wasm-nmt", "webllm"],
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

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await storageLocalGet<ExtensionSettings>(STORAGE_KEYS.settings);
  const merged = {
    ...DEFAULT_SETTINGS,
    ...(stored[STORAGE_KEYS.settings] as Partial<ExtensionSettings> | undefined),
  };

  if (typeof merged.enableSiteRecipeCache === "boolean") {
    merged.recipeCacheEnabled = merged.enableSiteRecipeCache;
  }

  merged.themePreference = normalizeThemePreference(merged.themePreference);
  merged.debugEnabledActions = normalizeDebugActionIds(merged.debugEnabledActions);

  merged.defaultFallbackProvider =
    normalizeTranslationProviderId(merged.defaultFallbackProvider) ??
    DEFAULT_SETTINGS.defaultFallbackProvider;
  if (!isRuntimeProviderEnabled(merged.defaultFallbackProvider)) {
    merged.defaultFallbackProvider = DEFAULT_SETTINGS.defaultFallbackProvider;
  }
  merged.preferredFallbackProvider =
    normalizeTranslationProviderId(merged.preferredFallbackProvider) ??
    merged.defaultFallbackProvider;
  if (!isRuntimeProviderEnabled(merged.preferredFallbackProvider)) {
    merged.preferredFallbackProvider = merged.defaultFallbackProvider;
  }
  merged.providerPriorityOrder = (
    merged.providerPriorityOrder
      ?.map((providerId) => normalizeTranslationProviderId(providerId))
      .filter((providerId): providerId is TranslationProviderId => Boolean(providerId)) ?? []
  ).filter((providerId, index, collection) => collection.indexOf(providerId) === index);
  merged.providerPriorityOrder = filterRuntimeProviderIds(merged.providerPriorityOrder);

  if (merged.providerPriorityOrder.length === 0) {
    merged.providerPriorityOrder = [...DEFAULT_SETTINGS.providerPriorityOrder];
  }

  return merged as ExtensionSettings;
}

export async function updateSettings(
  patch: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const nextSettings = {
    ...(await getSettings()),
    ...patch,
  };

  await storageLocalSet({
    [STORAGE_KEYS.settings]: nextSettings,
  });

  return nextSettings;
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
  return updateSettings({
    preferredFallbackProvider,
    defaultFallbackProvider: preferredFallbackProvider,
  });
}

export async function setPreferOllama(preferOllama: boolean): Promise<ExtensionSettings> {
  return updateSettings({ preferOllama });
}

export async function setOllamaBaseUrl(ollamaBaseUrl: string): Promise<ExtensionSettings> {
  return updateSettings({ ollamaBaseUrl });
}

export async function setPreferredOllamaModel(
  preferredOllamaModel: string,
): Promise<ExtensionSettings> {
  return updateSettings({ preferredOllamaModel });
}

export async function setOllamaAutoDetect(ollamaAutoDetect: boolean): Promise<ExtensionSettings> {
  return updateSettings({ ollamaAutoDetect });
}

export async function setWebllmEnabled(webllmEnabled: boolean): Promise<ExtensionSettings> {
  return updateSettings({ webllmEnabled });
}

export async function setWebllmAutoWarmup(webllmAutoWarmup: boolean): Promise<ExtensionSettings> {
  return updateSettings({ webllmAutoWarmup });
}

export async function setPreferredWebllmModel(
  preferredWebllmModel: string,
): Promise<ExtensionSettings> {
  return updateSettings({ preferredWebllmModel });
}

export async function setStartupMode(startupMode: StartupMode): Promise<ExtensionSettings> {
  return updateSettings({ startupMode });
}

export async function setWasmNmtEnabled(wasmNmtEnabled: boolean): Promise<ExtensionSettings> {
  return updateSettings({ wasmNmtEnabled });
}

export async function setWasmNmtAutoInitialize(
  wasmNmtAutoInitialize: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({ wasmNmtAutoInitialize });
}

export async function setPreferOfflineFallback(
  preferOfflineFallback: boolean,
): Promise<ExtensionSettings> {
  return updateSettings({ preferOfflineFallback });
}

export async function setProviderPriorityOrder(
  providerPriorityOrder: TranslationProviderId[],
): Promise<ExtensionSettings> {
  return updateSettings({ providerPriorityOrder });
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
