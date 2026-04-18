import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  storageLocalGet: vi.fn(),
  storageLocalSet: vi.fn(),
}));

vi.mock("~/lib/storage/local", () => ({
  storageLocalGet: mocks.storageLocalGet,
  storageLocalSet: mocks.storageLocalSet,
}));

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "en",
  },
}));

vi.mock("~/lib/debug/actions", () => ({
  normalizeDebugActionIds: (actionIds: string[] | undefined) => actionIds ?? [],
}));

vi.mock("~/lib/runtime/feature-flags", () => ({
  filterRuntimeProviderIds: (providerIds: string[]) => providerIds,
}));

vi.mock("~/lib/ai/model-ref", () => ({
  createAiModelRef: (providerId: string, modelId: string) => `${providerId}/${modelId}`,
  normalizeAiModelRef: (value: string | undefined) => value,
  normalizeAiModelRefs: (values: string[] | undefined) => values ?? [],
  parseAiModelRef: (value: string | undefined) => {
    if (!value || !value.includes("/")) {
      return undefined;
    }

    const slashIndex = value.indexOf("/");
    return {
      providerId: value.slice(0, slashIndex),
      modelId: value.slice(slashIndex + 1),
    };
  },
}));

vi.mock("~/lib/storage/keys", () => ({
  STORAGE_KEYS: {
    settings: "settings",
  },
}));

vi.mock("~/lib/translation/providers/base", () => ({
  getRegisteredTranslationProviders: () => [
    {
      id: "ollama",
      meta: {
        transport: "http-api",
        capabilities: {
          defaultEnabled: true,
        },
      },
    },
    {
      id: "wasm-nmt",
      meta: {
        transport: "local-runtime",
        capabilities: {
          defaultEnabled: true,
        },
      },
    },
    {
      id: "webllm",
      meta: {
        transport: "browser-direct",
        capabilities: {
          defaultEnabled: true,
        },
      },
    },
    {
      id: "lmstudio",
      meta: {
        transport: "http-api",
        capabilities: {
          defaultEnabled: false,
        },
      },
    },
    {
      id: "gateway",
      meta: {
        transport: "http-api",
        capabilities: {
          defaultEnabled: false,
        },
      },
    },
  ],
  listRegisteredTranslationProviderIds: () => [
    "ollama",
    "wasm-nmt",
    "webllm",
    "lmstudio",
    "gateway",
  ],
  normalizeRegisteredTranslationProviderId: (providerId: string | undefined) => providerId,
}));

import { getSettings } from "../settings";

describe("settings provider defaults", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.storageLocalGet.mockResolvedValue({});
  });

  it("normalizes gateway and lmstudio provider settings as disabled defaults", async () => {
    const settings = await getSettings();

    expect(settings.providerSettings.gateway).toEqual({
      enabled: false,
      transport: "http-api",
      baseUrl: "",
      model: "",
    });
    expect(settings.providerSettings.lmstudio).toEqual({
      enabled: false,
      transport: "http-api",
      baseUrl: "http://localhost:1234/v1",
      model: "",
    });
  });

  it("creates default ai gateway settings with local-first model refs", async () => {
    const settings = await getSettings();

    expect(settings.ai.model).toBe("ollama/llama3.2:3b");
    expect(settings.ai.smallModel).toBe("webllm/Llama-3.2-1B-Instruct-q4f16_1-MLC");
    expect(settings.ai.fallbackModels).toContain("webllm/Llama-3.2-1B-Instruct-q4f16_1-MLC");
    expect(settings.ai.enabledProviders).toEqual(["ollama", "webllm"]);
    expect(settings.ai.disabledProviders).toContain("gateway");
    expect(settings.ai.disabledProviders).toContain("lmstudio");
    expect(settings.ai.customProviders.lmstudio).toEqual({
      providerId: "lmstudio",
      label: "LM Studio",
      baseUrl: "http://localhost:1234/v1",
      defaultModel: undefined,
      preset: "lmstudio",
    });
  });

  it("migrates legacy gateway and provider order into ai settings", async () => {
    mocks.storageLocalGet.mockResolvedValue({
      settings: {
        preferredOllamaModel: "llama3.1",
        preferredWebllmModel: "Qwen2.5-7B-Instruct-q4f16_1-MLC",
        providerPriorityOrder: ["gateway", "ollama", "webllm", "wasm-nmt"],
        providerSettings: {
          gateway: {
            enabled: true,
            transport: "http-api",
            baseUrl: "https://gateway.example.com/v1",
            model: "gpt-4.1-mini",
          },
          ollama: {
            enabled: true,
            transport: "http-api",
            baseUrl: "http://127.0.0.1:11434",
            model: "llama3.1",
          },
          webllm: {
            enabled: true,
            transport: "browser-direct",
            model: "Qwen2.5-7B-Instruct-q4f16_1-MLC",
          },
        },
      },
    });

    const settings = await getSettings();

    expect(settings.ai.model).toBe("gateway/gpt-4.1-mini");
    expect(settings.ai.fallbackModels).toEqual([
      "ollama/llama3.1",
      "webllm/Qwen2.5-7B-Instruct-q4f16_1-MLC",
    ]);
    expect(settings.ai.enabledProviders).toEqual(["ollama", "webllm", "gateway"]);
    expect(settings.ai.customProviders.gateway).toEqual({
      providerId: "gateway",
      label: "AI Gateway",
      baseUrl: "https://gateway.example.com/v1",
      defaultModel: "gpt-4.1-mini",
      preset: "gateway",
    });
  });
});
