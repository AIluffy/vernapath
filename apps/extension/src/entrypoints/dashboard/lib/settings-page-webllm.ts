import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import {
  createWasmNmtRuntimeLoadModel,
  createWebLlmRuntimeLoadModel,
} from "~/lib/support/observability/runtime-load-models";
import {
  DEFAULT_WEBLLM_MODEL,
  GEMINI_NANO_WEBLLM_MODEL,
} from "~/lib/domains/translation/provider-definitions";
import { getFallbackProviderConfig } from "~/lib/domains/translation/selection";
import type { AppSettingsSummary } from "./app-settings-summary";
import type {
  BuildSettingsPageModelOptions,
  WasmNmtFallbackModelLoad,
  WebLlmFallbackModelLoad,
  WebLlmSettingsModel,
} from "./settings-page-model-types";

function getConfiguredFallbackWebLlmModel(summary: AppSettingsSummary): string {
  const modelField = summary.fallbackProviderConfigFields.find((field) => field.key === "model");
  const configuredModel = typeof modelField?.value === "string" ? modelField.value.trim() : "";
  const providerConfig = getFallbackProviderConfig(summary.settings.fallbackTranslation, "webllm");

  return configuredModel || providerConfig.model || DEFAULT_WEBLLM_MODEL;
}

export function createWebLlmFallbackModelLoad(
  summary: AppSettingsSummary,
): WebLlmFallbackModelLoad | null {
  return createWebLlmRuntimeLoadModel({
    selectedProviderId: summary.settings.fallbackTranslation.selection.selectedProviderId,
    model: getConfiguredFallbackWebLlmModel(summary),
    runtimeState: summary.runtime.webllmRuntimeState,
    cachedModels: summary.webllmCachedModels,
    fallbackState: "checking",
  });
}

export function createWasmNmtFallbackModelLoad(
  summary: AppSettingsSummary,
): WasmNmtFallbackModelLoad | null {
  const selectedProviderId = summary.settings.fallbackTranslation.selection.selectedProviderId;
  if (selectedProviderId !== "wasm-nmt") {
    return null;
  }

  return createWasmNmtRuntimeLoadModel({
    selectedProviderId,
    runtimeState: summary.runtime.wasmNmtRuntimeState,
    sourceLanguage:
      summary.runtime.currentLanguagePair.source || summary.settings.sourceLanguage || "auto",
    targetLanguage:
      summary.runtime.currentLanguagePair.target || summary.settings.defaultTargetLanguage,
  });
}

export function createFallbackWebLlmModelOption(model: string): WebLlmModelOption {
  if (model === GEMINI_NANO_WEBLLM_MODEL) {
    return {
      value: GEMINI_NANO_WEBLLM_MODEL,
      label: "Gemini Nano",
      vram: 0,
      contextWindow: 0,
      lowResource: true,
      family: "Chrome",
      browserEmbedded: true,
      pinned: true,
      sourceLabel: "Chrome embedded model",
    };
  }

  return {
    value: model,
    label: model,
    vram: 0,
    contextWindow: 4096,
    lowResource: false,
    family: "Other",
  };
}

export function resolveWebLlmModelOptions(
  model: string,
  options: BuildSettingsPageModelOptions,
): WebLlmModelOption[] {
  if (options.webllmModelOptions && options.webllmModelOptions.length > 0) {
    return options.webllmModelOptions;
  }

  return model ? [createFallbackWebLlmModelOption(model)] : [];
}

function createWebLlmSettingsRuntimeStateFallback(model: string): StoredWebLlmRuntimeState {
  return {
    state: "checking",
    model,
    supported: true,
    host: "none",
    transport: "none",
    updatedAt: new Date().toISOString(),
  };
}

export function createWebLlmSettingsModel(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
): WebLlmSettingsModel {
  const providerConfig = getFallbackProviderConfig(summary.settings.fallbackTranslation, "webllm");
  const model = providerConfig.model || DEFAULT_WEBLLM_MODEL;

  return {
    enabled: providerConfig.enabled !== false,
    selectedAsFallback:
      summary.settings.fallbackTranslation.selection.selectedProviderId === "webllm",
    autoWarmup: providerConfig.loadPolicy === "eager",
    model,
    modelOptions: resolveWebLlmModelOptions(model, options),
    state: summary.runtime.webllmRuntimeState ?? createWebLlmSettingsRuntimeStateFallback(model),
    cachedModels: summary.webllmCachedModels,
  };
}
