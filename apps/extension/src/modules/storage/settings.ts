import { normalizeAiProviderId } from "~/modules/ai/capabilities";
import appConfig from "~/app.config";
import { STORAGE_KEYS } from "~/modules/storage/keys";
import type { TranslationProviderId } from "~/modules/translation/providers/base";

export type DefaultFallbackProvider = TranslationProviderId;
export type StartupMode = "lite" | "auto" | "enhanced";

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

export interface ExtensionSettings {
  sourceLanguage: string;
  defaultTargetLanguage: string;
  nativeFirst: boolean;
  debug: boolean;
  // Legacy storage alias kept only for backward compatibility.
  // `preferredFallbackProvider` is the canonical setting used by runtime code.
  defaultFallbackProvider: DefaultFallbackProvider;
  preferredFallbackProvider: DefaultFallbackProvider;
  preferOllama: boolean;
  ollamaBaseUrl: string;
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
  llmRecipeAssistEnabled: boolean;
  recipeCacheEnabled: boolean;
  recipeCacheTtlHours: number;
  minConfidenceForSkippingLlm: number;
  allowRecipeAutoPromote: boolean;
  diagnosticsEnabled: boolean;
  performanceTracingEnabled: boolean;
  cacheEnabled: boolean;
  translationCacheEnabled: boolean;
  maxRecentLogs: number;
  maxCacheEntries: number;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  sourceLanguage: appConfig.defaultSourceLanguage,
  defaultTargetLanguage: appConfig.defaultTargetLanguage,
  nativeFirst: true,
  debug: false,
  defaultFallbackProvider: "mock",
  preferredFallbackProvider: "mock",
  preferOllama: true,
  ollamaBaseUrl: "http://127.0.0.1:11434",
  enableSiteRecipeCache: true,
  webllmEnabled: true,
  webllmAutoWarmup: false,
  preferredWebllmModel: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
  startupMode: "auto",
  wasmNmtEnabled: true,
  wasmNmtAutoInitialize: true,
  preferOfflineFallback: false,
  providerPriorityOrder: ["ollama", "wasm-nmt", "webllm", "mock"],
  llmRecipeAssistEnabled: true,
  recipeCacheEnabled: true,
  recipeCacheTtlHours: 168,
  minConfidenceForSkippingLlm: 0.74,
  allowRecipeAutoPromote: true,
  diagnosticsEnabled: true,
  performanceTracingEnabled: true,
  cacheEnabled: true,
  translationCacheEnabled: true,
  maxRecentLogs: 20,
  maxCacheEntries: 200,
};

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.settings);
  const merged = {
    ...DEFAULT_SETTINGS,
    ...(stored[STORAGE_KEYS.settings] as Partial<ExtensionSettings> | undefined),
  };

  if (typeof merged.enableSiteRecipeCache === "boolean") {
    merged.recipeCacheEnabled = merged.enableSiteRecipeCache;
  }

  merged.defaultFallbackProvider =
    normalizeTranslationProviderId(merged.defaultFallbackProvider) ??
    DEFAULT_SETTINGS.defaultFallbackProvider;
  merged.preferredFallbackProvider =
    normalizeTranslationProviderId(merged.preferredFallbackProvider) ??
    merged.defaultFallbackProvider;
  merged.providerPriorityOrder = (
    merged.providerPriorityOrder
      ?.map((providerId) => normalizeTranslationProviderId(providerId))
      .filter((providerId): providerId is TranslationProviderId => Boolean(providerId)) ?? []
  ).filter((providerId, index, collection) => collection.indexOf(providerId) === index);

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

  await browser.storage.local.set({
    [STORAGE_KEYS.settings]: nextSettings,
  });

  return nextSettings;
}

export async function setDefaultTargetLanguage(
  defaultTargetLanguage: string,
): Promise<ExtensionSettings> {
  return updateSettings({ defaultTargetLanguage });
}

export async function setNativeFirst(nativeFirst: boolean): Promise<ExtensionSettings> {
  return updateSettings({ nativeFirst });
}

export async function setDebug(debug: boolean): Promise<ExtensionSettings> {
  return updateSettings({ debug });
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

export async function setMaxRecentLogs(maxRecentLogs: number): Promise<ExtensionSettings> {
  return updateSettings({ maxRecentLogs });
}

export async function setMaxCacheEntries(maxCacheEntries: number): Promise<ExtensionSettings> {
  return updateSettings({ maxCacheEntries });
}
