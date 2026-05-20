import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "zh-CN",
  },
}));

vi.mock("~/lib/support/debug/actions", () => ({
  normalizeDebugActionIds: (actionIds: string[] | undefined) => actionIds ?? [],
}));

vi.mock("~/lib/domains/ai/model-ref", () => ({
  createAiModelRef: (providerId: string, modelId: string) => `${providerId}/${modelId}`,
  normalizeAiModelRef: (value: string | undefined) => value,
}));

vi.mock("~/lib/domains/translation/provider-definitions", () => ({
  DEFAULT_LM_STUDIO_BASE_URL: "http://localhost:1234/v1",
  DEFAULT_OLLAMA_BASE_URL: "http://127.0.0.1:11434",
  DEFAULT_WEBLLM_MODEL: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
}));

vi.mock("~/lib/domains/translation/selection", () => ({
  DEFAULT_FALLBACK_TRANSLATION_SETTINGS: {
    mode: "strict-selected-provider",
    selection: {
      selectedProviderId: "ollama",
      selectedModel: undefined,
    },
    providerConfigs: {
      ollama: {
        enabled: true,
        transport: "http-api",
        baseUrl: "http://127.0.0.1:11434",
        model: "",
        loadPolicy: "on-select",
      },
      webllm: {
        enabled: true,
        transport: "browser-direct",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        loadPolicy: "manual",
      },
      "wasm-nmt": {
        enabled: true,
        transport: "local-runtime",
        loadPolicy: "on-select",
      },
    },
  },
  getFallbackProviderConfig: (settings: any, providerId: string) =>
    settings.providerConfigs[providerId] ?? {},
  getFallbackProviderPriority: (settings: any) =>
    [settings.selection.selectedProviderId, ...Object.keys(settings.providerConfigs)].filter(
      (providerId, index, values) => values.indexOf(providerId) === index,
    ),
  normalizeFallbackTranslationSettings: (settings: any) =>
    settings ?? {
      mode: "strict-selected-provider",
      selection: {
        selectedProviderId: "ollama",
        selectedModel: undefined,
      },
      providerConfigs: {
        ollama: {
          enabled: true,
          transport: "http-api",
          baseUrl: "http://127.0.0.1:11434",
          model: "",
          loadPolicy: "on-select",
        },
        webllm: {
          enabled: true,
          transport: "browser-direct",
          model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
          loadPolicy: "manual",
        },
        "wasm-nmt": {
          enabled: true,
          transport: "local-runtime",
          loadPolicy: "on-select",
        },
      },
    },
}));

import {
  DEFAULT_PROVIDER_RUNTIME_SETTINGS,
  DEFAULT_SYSTEM_TUNING,
  DEFAULT_USER_SETTINGS,
  getProviderRuntimeSettingsSlice,
  getSystemTuningSlice,
  getUserSettingsSlice,
  resolveRuntimePolicy,
  syncLegacyProviderRuntimeFields,
} from "../index";

describe("resolved runtime policy", () => {
  it("maps defaults into grouped runtime policy", () => {
    const settings = {
      ...DEFAULT_USER_SETTINGS,
      ...DEFAULT_SYSTEM_TUNING,
      ...DEFAULT_PROVIDER_RUNTIME_SETTINGS,
    };

    const policy = resolveRuntimePolicy(settings);

    expect(policy.user.defaultTargetLanguage).toBe("zh-CN");
    expect(policy.nativeLanguage.nativeFirst).toBe(false);
    expect(policy.translation.fallbackMode).toBe("strict-selected-provider");
    expect(policy.providerRuntime.ollama.baseUrl).toBe("http://127.0.0.1:11434");
    expect(policy.diagnostics.cacheEnabled).toBe(true);
  });

  it("keeps layer slices stable when recomposed", () => {
    const settings = syncLegacyProviderRuntimeFields({
      ...DEFAULT_PROVIDER_RUNTIME_SETTINGS,
      fallbackTranslation: {
        ...DEFAULT_USER_SETTINGS.fallbackTranslation,
        providerConfigs: {
          ...DEFAULT_USER_SETTINGS.fallbackTranslation.providerConfigs,
          webllm: {
            enabled: true,
            transport: "browser-direct",
            model: "custom-webllm",
            loadPolicy: "eager",
          },
        },
      },
    });

    const recomposed = {
      ...getUserSettingsSlice({
        ...DEFAULT_USER_SETTINGS,
        ...DEFAULT_SYSTEM_TUNING,
        ...settings,
      }),
      ...getSystemTuningSlice({
        ...DEFAULT_USER_SETTINGS,
        ...DEFAULT_SYSTEM_TUNING,
        ...settings,
      }),
      ...getProviderRuntimeSettingsSlice({
        ...DEFAULT_USER_SETTINGS,
        ...DEFAULT_SYSTEM_TUNING,
        ...settings,
      }),
    };

    expect(recomposed.preferredWebllmModel).toBe("custom-webllm");
    expect(recomposed.webllmAutoWarmup).toBe(true);
    expect(recomposed.recipeCacheEnabled).toBe(DEFAULT_SYSTEM_TUNING.recipeCacheEnabled);
  });

  it("preserves critical fallback behavior fields after sync", () => {
    const settings = syncLegacyProviderRuntimeFields({
      ...DEFAULT_PROVIDER_RUNTIME_SETTINGS,
      fallbackTranslation: {
        ...DEFAULT_USER_SETTINGS.fallbackTranslation,
        selection: {
          selectedProviderId: "webllm",
          selectedModel: "custom-webllm",
        },
        providerConfigs: {
          ...DEFAULT_USER_SETTINGS.fallbackTranslation.providerConfigs,
          webllm: {
            enabled: false,
            transport: "browser-direct",
            model: "custom-webllm",
            loadPolicy: "eager",
          },
        },
      },
    });

    expect(settings.webllmEnabled).toBe(false);
    expect(settings.webllmAutoWarmup).toBe(true);
    expect(settings.preferredWebllmModel).toBe("custom-webllm");
  });
});
