import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  storageLocalGet: vi.fn(),
  storageLocalSet: vi.fn(),
}));

vi.mock("~/lib/platform/storage/local", () => ({
  storageLocalGet: mocks.storageLocalGet,
  storageLocalSet: mocks.storageLocalSet,
}));

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "zh-CN",
  },
}));

vi.mock("~/lib/platform/storage/keys", () => ({
  STORAGE_KEYS: {
    settings: "settings",
  },
}));

vi.mock("~/lib/platform/runtime/feature-flags", () => ({
  filterRuntimeProviderIds: (providerIds: string[]) => providerIds,
}));

vi.mock("~/lib/domains/ai/model-ref", () => ({
  createAiModelRef: (providerId: string, modelId: string) => `${providerId}/${modelId}`,
  normalizeAiModelRef: (value: string | undefined) => value,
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
      "wasm-nmt": {
        enabled: true,
        transport: "local-runtime",
        loadPolicy: "on-select",
        registryUrl: "https://bergamot.s3.amazonaws.com/models/index.json",
      },
      webllm: {
        enabled: true,
        transport: "browser-direct",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        loadPolicy: "manual",
      },
      lmstudio: {
        enabled: false,
        transport: "http-api",
        baseUrl: "http://localhost:1234/v1",
        model: "",
      },
      gateway: {
        enabled: false,
        transport: "http-api",
        baseUrl: "",
        model: "",
      },
    },
  },
  DEFAULT_LM_STUDIO_BASE_URL: "http://localhost:1234/v1",
  DEFAULT_OLLAMA_BASE_URL: "http://127.0.0.1:11434",
  DEFAULT_WEBLLM_MODEL: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
  getFallbackProviderConfig: (
    settings: {
      selection: { selectedProviderId: string; selectedModel?: string };
      providerConfigs: Record<string, Record<string, unknown>>;
    },
    providerId: string,
  ) => {
    const config = settings.providerConfigs[providerId] ?? {};
    if (
      settings.selection.selectedProviderId === providerId &&
      settings.selection.selectedModel !== undefined
    ) {
      return {
        ...config,
        model: settings.selection.selectedModel,
      };
    }

    return config;
  },
  getFallbackProviderPriority: (settings: {
    selection: { selectedProviderId: string };
    providerConfigs: Record<string, { enabled?: boolean }>;
  }) => {
    const selected = settings.selection.selectedProviderId;
    const enabled = Object.entries(settings.providerConfigs)
      .filter(([, config]) => config.enabled !== false)
      .map(([providerId]) => providerId);
    return [selected, ...enabled].filter(
      (providerId, index, collection) => collection.indexOf(providerId) === index,
    );
  },
  normalizeFallbackTranslationSettings: (settings: Record<string, unknown> | undefined) =>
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
        "wasm-nmt": {
          enabled: true,
          transport: "local-runtime",
          loadPolicy: "on-select",
          registryUrl: "https://bergamot.s3.amazonaws.com/models/index.json",
        },
        webllm: {
          enabled: true,
          transport: "browser-direct",
          model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
          loadPolicy: "manual",
        },
        lmstudio: {
          enabled: false,
          transport: "http-api",
          baseUrl: "http://localhost:1234/v1",
          model: "",
        },
        gateway: {
          enabled: false,
          transport: "http-api",
          baseUrl: "",
          model: "",
        },
      },
    },
  normalizeRegisteredTranslationProviderId: (providerId: string | undefined) => providerId,
}));

vi.mock("~/lib/domains/translation/providers/base", () => ({
  normalizeRegisteredTranslationProviderId: (providerId: string | undefined) => providerId,
}));

vi.mock("~/lib/domains/translation/provider-definitions", () => ({
  DEFAULT_LM_STUDIO_BASE_URL: "http://localhost:1234/v1",
  DEFAULT_OLLAMA_BASE_URL: "http://127.0.0.1:11434",
  DEFAULT_WEBLLM_MODEL: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
}));

import {
  getSettings,
  setFallbackProviderConfig,
  setFallbackTranslationMode,
  setSelectedFallbackModel,
  setSelectedFallbackProvider,
} from "../settings";

describe("fallback translation settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    mocks.storageLocalGet.mockResolvedValue({});
    mocks.storageLocalSet.mockResolvedValue(undefined);
  });

  it("includes fallbackTranslation in default settings", async () => {
    const settings = await getSettings();

    expect(settings.fallbackTranslation).toEqual({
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
        "wasm-nmt": {
          enabled: true,
          transport: "local-runtime",
          loadPolicy: "on-select",
          registryUrl: "https://bergamot.s3.amazonaws.com/models/index.json",
        },
        webllm: {
          enabled: true,
          transport: "browser-direct",
          model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
          loadPolicy: "manual",
        },
        lmstudio: {
          enabled: false,
          transport: "http-api",
          baseUrl: "http://localhost:1234/v1",
          model: "",
        },
        gateway: {
          enabled: false,
          transport: "http-api",
          baseUrl: "",
          model: "",
        },
      },
    });
  });

  it("falls back to the app target language with native-first disabled", async () => {
    vi.stubGlobal("navigator", {
      languages: ["it-IT"],
      language: "it-IT",
    });

    const settings = await getSettings();

    expect(settings.defaultTargetLanguage).toBe("zh-CN");
    expect(settings.nativeFirst).toBe(false);
  });

  it("uses the browser language as the new-install target when it matches common options", async () => {
    vi.stubGlobal("navigator", {
      languages: ["fr-CA", "en-US"],
      language: "fr-CA",
    });

    const settings = await getSettings();

    expect(settings.defaultTargetLanguage).toBe("fr");
  });

  it("keeps a stored target language before browser preferences", async () => {
    vi.stubGlobal("navigator", {
      languages: ["fr-CA", "en-US"],
      language: "fr-CA",
    });
    mocks.storageLocalGet.mockResolvedValue({
      settings: {
        defaultTargetLanguage: "ja",
      },
    });

    const settings = await getSettings();

    expect(settings.defaultTargetLanguage).toBe("ja");
  });

  it("sets selectedProviderId", async () => {
    await setSelectedFallbackProvider("webllm");

    expect(mocks.storageLocalSet).toHaveBeenCalledWith({
      settings: expect.objectContaining({
        fallbackTranslation: expect.objectContaining({
          selection: expect.objectContaining({
            selectedProviderId: "webllm",
          }),
        }),
      }),
    });
  });

  it("sets selectedModel", async () => {
    await setSelectedFallbackModel("llama3.2:latest");

    expect(mocks.storageLocalSet).toHaveBeenCalledWith({
      settings: expect.objectContaining({
        fallbackTranslation: expect.objectContaining({
          selection: expect.objectContaining({
            selectedModel: "llama3.2:latest",
          }),
        }),
      }),
    });
  });

  it("sets mode", async () => {
    await setFallbackTranslationMode("strict-selected-provider");

    expect(mocks.storageLocalSet).toHaveBeenCalledWith({
      settings: expect.objectContaining({
        fallbackTranslation: expect.objectContaining({
          mode: "strict-selected-provider",
        }),
      }),
    });
  });

  it("sets provider config", async () => {
    await setFallbackProviderConfig("gateway", {
      enabled: true,
      baseUrl: "https://gateway.example.com/v1",
      model: "gpt-4.1-mini",
    });

    expect(mocks.storageLocalSet).toHaveBeenCalledWith({
      settings: expect.objectContaining({
        fallbackTranslation: expect.objectContaining({
          providerConfigs: expect.objectContaining({
            gateway: expect.objectContaining({
              enabled: true,
              baseUrl: "https://gateway.example.com/v1",
              model: "gpt-4.1-mini",
            }),
          }),
        }),
      }),
    });
  });
});
