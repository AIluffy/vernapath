import { DEFAULT_OLLAMA_BASE_URL } from "~/lib/domains/ai/providers/ollama";
import {
  setAutoFallback,
  setAutoVerify,
  setCacheEnabled,
  setDebug,
  setDetectionStrictness,
  setDiagnosticsEnabled,
  getSettings,
  setLlmRecipeAssistEnabled,
  setLocaleNormalizationStrategy,
  setMaxCacheEntries,
  setMaxRecentLogs,
  setMaxRetry,
  setMinConfidenceForSkippingLlm,
  setOllamaHealthCheckIntervalMinutes,
  setPerformanceTracingEnabled,
  setQualityStrategy,
  setRecipeCacheEnabled,
  setRecipeCacheTtlHours,
  setTranslationCacheEnabled,
  type DetectionStrictness,
  type LocaleNormalizationStrategy,
  type QualityStrategy,
} from "~/lib/domains/settings/store";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
  setTranslationProviderConfigField,
  setProviderBaseUrl,
  setProviderEnabled,
  setProviderModel,
} from "~/lib/domains/translation/settings-store";
import { switchWebllmModel } from "~/lib/support/observability/runtime-actions";
import type { AppSettingsSummary } from "./app-settings-types";
import {
  getCachedLmStudioEndpointInspection,
  getCachedOllamaEndpointInspection,
  getLocalServerInspectionCacheTtlMs,
} from "./app-settings-local-server-inspections";
import { buildOllamaBaseUrl } from "./app-settings-parsers";
import { refreshAfter } from "./app-settings-action-refresh";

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

export async function saveWebllmAutoLoadValue(
  webllmAutoLoad: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setTranslationProviderConfigField(
      "webllm",
      "loadPolicy",
      webllmAutoLoad ? "eager" : "manual",
    );
  });
}

export async function saveWebllmProviderEnabledValue(
  webllmProviderEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderEnabled("webllm", webllmProviderEnabled);
  });
}

export async function saveWasmNmtProviderEnabledValue(
  wasmNmtProviderEnabled: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderEnabled("wasm-nmt", wasmNmtProviderEnabled);
  });
}

export async function saveWasmNmtAutoLoadValue(
  wasmNmtAutoLoad: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setTranslationProviderConfigField(
      "wasm-nmt",
      "loadPolicy",
      wasmNmtAutoLoad ? "eager" : "on-select",
    );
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

export async function saveOllamaProviderBaseUrlAndPort(
  baseUrl: string,
  port: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderBaseUrl("ollama", buildOllamaBaseUrl(baseUrl, port));
  });
}

export async function saveOllamaModelValue(ollamaModel: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setProviderModel("ollama", ollamaModel);
  });
}

export async function saveOllamaHealthCheckIntervalValue(
  ollamaHealthCheckIntervalMinutes: number,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setOllamaHealthCheckIntervalMinutes(ollamaHealthCheckIntervalMinutes);
  });
}

export async function saveWebllmModelValue(webllmModel: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await switchWebllmModel(webllmModel);
  });
}

export async function testOllamaConnection(): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const [translationSettings, appSettings] = await Promise.all([
      getTranslationSettings(),
      getSettings(),
    ]);
    const ollamaSettings = getProviderSettingsEntry(translationSettings, "ollama");
    await getCachedOllamaEndpointInspection(ollamaSettings.baseUrl ?? DEFAULT_OLLAMA_BASE_URL, {
      cacheTtlMs: getLocalServerInspectionCacheTtlMs(appSettings.ollamaHealthCheckIntervalMinutes),
      forceRefresh: true,
    });
  });
}

export async function refreshOllamaModels(): Promise<AppSettingsSummary> {
  return refreshLocalServerModels("ollama");
}

export async function refreshLocalServerModels(
  providerId: "ollama" | "lmstudio",
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    const [translationSettings, appSettings] = await Promise.all([
      getTranslationSettings(),
      getSettings(),
    ]);
    const cacheTtlMs = getLocalServerInspectionCacheTtlMs(
      appSettings.ollamaHealthCheckIntervalMinutes,
    );

    if (providerId === "ollama") {
      const ollamaSettings = getProviderSettingsEntry(translationSettings, "ollama");
      const inspection = await getCachedOllamaEndpointInspection(
        ollamaSettings.baseUrl ?? DEFAULT_OLLAMA_BASE_URL,
        {
          cacheTtlMs,
          forceRefresh: true,
        },
      );
      const preferredModel = ollamaSettings.model || inspection.detectedModel;
      if (preferredModel) {
        await setProviderModel("ollama", preferredModel);
      }
      return;
    }

    const lmstudioSettings = getProviderSettingsEntry(translationSettings, "lmstudio");
    const inspection = await getCachedLmStudioEndpointInspection(lmstudioSettings.baseUrl, {
      cacheTtlMs,
      forceRefresh: true,
    });
    const preferredModel = lmstudioSettings.model || inspection.detectedModel;
    if (preferredModel) {
      await setProviderModel("lmstudio", preferredModel);
    }
  });
}
