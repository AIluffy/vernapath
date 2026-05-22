import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { ExtensionSettings } from "~/lib/platform/storage/settings";
import type { AiCatalogProvider, AiHealthStore, AiSettings } from "../types";

const mocks = vi.hoisted(() => ({
  getSettings: vi.fn(),
  getAiCatalogSnapshot: vi.fn(),
  getAiProviderCredentials: vi.fn(),
  getAiProviderHealthSnapshot: vi.fn(),
  setAiProviderHealthSnapshot: vi.fn(),
  fetchWithTimeout: vi.fn(),
  probeHttpEndpoint: vi.fn(),
  generateWithOpenAiCompatibleProvider: vi.fn(),
  translateWithOpenAiCompatibleProvider: vi.fn(),
  setStoredAiProviderState: vi.fn(),
  inspectOllamaEndpoint: vi.fn(),
  ollamaGenerate: vi.fn(),
  ollamaTranslate: vi.fn(),
  webllmGenerate: vi.fn(),
  webllmTranslate: vi.fn(),
  webllmGetStatus: vi.fn(),
}));

vi.mock("~/lib/platform/storage/settings", () => ({
  getSettings: mocks.getSettings,
}));

vi.mock("~/lib/domains/ai/catalog", () => ({
  getAiCatalogSnapshot: mocks.getAiCatalogSnapshot,
}));

vi.mock("~/lib/domains/ai/credentials", () => ({
  getAiProviderCredentials: mocks.getAiProviderCredentials,
}));

vi.mock("~/lib/domains/ai/health", () => ({
  getAiProviderHealthSnapshot: mocks.getAiProviderHealthSnapshot,
  setAiProviderHealthSnapshot: mocks.setAiProviderHealthSnapshot,
}));

vi.mock("~/lib/domains/ai/runtime/healthcheck", () => ({
  fetchWithTimeout: mocks.fetchWithTimeout,
  probeHttpEndpoint: mocks.probeHttpEndpoint,
}));

vi.mock("~/lib/domains/ai/openai-compatible", () => ({
  generateWithOpenAiCompatibleProvider: mocks.generateWithOpenAiCompatibleProvider,
  translateWithOpenAiCompatibleProvider: mocks.translateWithOpenAiCompatibleProvider,
}));

vi.mock("~/lib/domains/ai/runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

vi.mock("~/lib/domains/ai/providers/ollama", () => ({
  ollamaAiProvider: {
    generate: mocks.ollamaGenerate,
    translate: mocks.ollamaTranslate,
  },
  inspectOllamaEndpoint: mocks.inspectOllamaEndpoint,
}));

vi.mock("~/lib/domains/ai/runtime/webllm-runtime", () => ({
  getWebLlmProviderState: mocks.webllmGetStatus,
  generateWithWebLlmRuntime: mocks.webllmGenerate,
  translateWithWebLlmRuntime: mocks.webllmTranslate,
}));

vi.mock("~/lib/domains/ai/model-ref", () => ({
  createAiModelRef: (providerId: string, modelId: string) => `${providerId}/${modelId}`,
  normalizeAiModelRefs: (values: string[]) =>
    values.filter(
      (value, index, collection) => Boolean(value) && collection.indexOf(value) === index,
    ),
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

import {
  inspectAiGatewayCandidates,
  resolveAiProviderExecutionConfig,
  translateWithResolvedAiProvider,
} from "../gateway";

function createProvider(providerId: string, modelIds: string[]): AiCatalogProvider {
  return {
    id: providerId,
    name: providerId,
    label: providerId,
    transport: providerId === "webllm" ? "browser-direct" : "http-api",
    available: true,
    catalogSource:
      providerId === "ollama" || providerId === "webllm" ? "local-overlay" : "models.dev",
    defaultModel: `${providerId}/${modelIds[0]}` as `${string}/${string}`,
    models: Object.fromEntries(
      modelIds.map((modelId) => [
        modelId,
        {
          id: modelId,
          name: modelId,
          providerId,
          modelRef: `${providerId}/${modelId}` as `${string}/${string}`,
          inputModalities: ["text"],
          outputModalities: ["text"],
          catalogSource:
            providerId === "ollama" || providerId === "webllm" ? "local-overlay" : "models.dev",
        },
      ]),
    ),
  };
}

function createSettings(ai: Partial<AiSettings>): ExtensionSettings {
  return {
    ai: {
      smallModel: "webllm/Llama-3.2-1B-Instruct-q4f16_1-MLC",
      enabledProviders: [],
      disabledProviders: [],
      providerOverrides: {},
      customProviders: {},
      retryCount: 2,
      timeoutMs: 1_500,
      catalogMaxAgeHours: 24,
      ...ai,
    },
    fallbackTranslation: {
      mode: "strict-selected-provider",
      selection: {
        selectedProviderId: "ollama",
      },
      providerConfigs: {},
    },
  } as ExtensionSettings;
}

function createReadyHealthStore(providerIds: string[]): AiHealthStore["providers"] {
  return Object.fromEntries(
    providerIds.map((providerId) => [
      providerId,
      {
        providerId,
        status: "ready",
        checkedAt: new Date().toISOString(),
        availableModels: [],
      },
    ]),
  );
}

describe("ai gateway resolved execution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAiProviderCredentials.mockResolvedValue(null);
    mocks.getAiProviderHealthSnapshot.mockImplementation(async (providerId: string) => {
      return (
        createReadyHealthStore(["openai", "anthropic", "ollama", "webllm", "lmstudio"])[
          providerId
        ] ?? null
      );
    });
    mocks.getAiCatalogSnapshot.mockResolvedValue({
      source: "network",
      updatedAt: new Date().toISOString(),
      providers: {
        openai: createProvider("openai", ["gpt-4.1-mini"]),
        anthropic: createProvider("anthropic", ["claude-3.5-haiku"]),
        ollama: createProvider("ollama", ["llama3.2:3b"]),
        webllm: createProvider("webllm", ["Llama-3.2-1B-Instruct-q4f16_1-MLC"]),
        lmstudio: createProvider("lmstudio", ["qwen2.5-7b-instruct"]),
      },
    });
  });

  it("translates successfully with a single resolved provider and model", async () => {
    const settings = createSettings({});
    const resolved = await resolveAiProviderExecutionConfig(
      {
        providerId: "openai",
        modelId: "gpt-4.1-mini",
        baseUrl: "https://api.openai.example/v1",
        transport: "http-api",
      },
      {
        task: "translation",
        settings,
      },
    );

    mocks.translateWithOpenAiCompatibleProvider.mockResolvedValue({
      text: "你好",
      providerId: "openai",
      model: "gpt-4.1-mini",
    });

    const result = await translateWithResolvedAiProvider(
      {
        sourceLang: "en",
        targetLang: "zh",
        text: "hello",
      },
      resolved,
    );

    expect(mocks.translateWithOpenAiCompatibleProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: "openai",
        modelId: "gpt-4.1-mini",
        baseUrl: "https://api.openai.example/v1",
        transport: "http-api",
      }),
      expect.objectContaining({
        text: "hello",
        targetLang: "zh",
        model: "gpt-4.1-mini",
      }),
    );
    expect(result).toEqual({
      providerId: "openai",
      modelRef: "openai/gpt-4.1-mini",
      modelId: "gpt-4.1-mini",
      text: "你好",
      raw: undefined,
    });
  });

  it("applies retryCount only to the current resolved candidate", async () => {
    const settings = createSettings({});
    const resolved = await resolveAiProviderExecutionConfig(
      {
        providerId: "openai",
        modelId: "gpt-4.1-mini",
        baseUrl: "https://api.openai.example/v1",
        transport: "http-api",
      },
      {
        task: "translation",
        settings,
      },
    );

    mocks.translateWithOpenAiCompatibleProvider
      .mockRejectedValueOnce(new Error("network timeout"))
      .mockResolvedValueOnce({
        text: "你好",
        providerId: "openai",
        model: "gpt-4.1-mini",
      });

    const result = await translateWithResolvedAiProvider(
      {
        sourceLang: "en",
        targetLang: "zh",
        text: "hello",
      },
      resolved,
      {
        retryCount: 1,
      },
    );

    expect(mocks.translateWithOpenAiCompatibleProvider).toHaveBeenCalledTimes(2);
    expect(result.providerId).toBe("openai");
    expect(result.modelId).toBe("gpt-4.1-mini");
  });

  it("resolves and executes the explicit selected provider without relying on any implicit chain", async () => {
    const settings = createSettings({
      smallModel: "anthropic/claude-3.5-haiku",
      enabledProviders: ["anthropic"],
      disabledProviders: ["ollama"],
      retryCount: 0,
    });
    const resolved = await resolveAiProviderExecutionConfig(
      {
        providerId: "ollama",
        modelId: "llama3.2:3b",
        baseUrl: "http://127.0.0.1:11434",
        transport: "http-api",
      },
      {
        task: "translation",
        settings,
      },
    );
    mocks.ollamaTranslate.mockResolvedValue({
      text: "你好",
      providerId: "ollama",
      model: "llama3.2:3b",
    });

    const result = await translateWithResolvedAiProvider(
      {
        sourceLang: "en",
        targetLang: "zh",
        text: "hello",
      },
      resolved,
      {
        retryCount: settings.ai.retryCount,
      },
    );

    expect(mocks.ollamaTranslate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "llama3.2:3b",
        baseUrl: "http://127.0.0.1:11434",
        targetLang: "zh",
      }),
    );
    expect(mocks.translateWithOpenAiCompatibleProvider).not.toHaveBeenCalled();
    expect(result).toEqual({
      text: "你好",
      providerId: "ollama",
      modelRef: "ollama/llama3.2:3b",
      modelId: "llama3.2:3b",
    });
  });

  it("excludes background-hosted providers from page-side structured detection candidates", async () => {
    const settings = createSettings({
      enabledProviders: ["ollama", "webllm", "lmstudio"],
    });

    const candidates = await inspectAiGatewayCandidates({
      task: "structured-detection",
      settings,
      excludeBackgroundHosts: true,
    });

    expect(candidates.map((candidate) => candidate.providerId)).toEqual(["webllm"]);
    expect(mocks.inspectOllamaEndpoint).not.toHaveBeenCalled();
  });
});
