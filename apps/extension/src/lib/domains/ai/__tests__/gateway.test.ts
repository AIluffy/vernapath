import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type {
  AiCatalogProvider,
  AiGenerateResult,
  AiHealthStore,
  AiSettings,
  AiTranslateResult,
} from "../types";

const gatewayState = vi.hoisted(() => ({
  settings: null as AiSettings | null,
  catalog: null as {
    source: string;
    updatedAt: string;
    providers: Record<string, AiCatalogProvider>;
  } | null,
  healthByProvider: new Map<string, AiHealthStore["providers"][string]>(),
  openAiCompatibleGenerateResults: [] as Array<AiGenerateResult | Error>,
  openAiCompatibleTranslateResults: [] as Array<AiTranslateResult | Error>,
  ollamaGenerateResults: [] as Array<AiGenerateResult | Error>,
  ollamaTranslateResults: [] as Array<AiTranslateResult | Error>,
  webllmGenerateResults: [] as Array<AiGenerateResult | Error>,
  webllmTranslateResults: [] as Array<AiTranslateResult | Error>,
  credentialByProvider: new Map<string, unknown>(),
}));

function shiftProviderResult<TResult>(queue: Array<TResult | Error>, label: string): TResult {
  const result = queue.shift();
  if (!result) {
    throw new Error(`Unexpected ${label} execution.`);
  }

  if (result instanceof Error) {
    throw result;
  }

  return result;
}

vi.mock("~/lib/domains/ai/settings-store", () => ({
  getAiSettings: async () => gatewayState.settings,
}));

vi.mock("~/lib/domains/ai/catalog", () => ({
  getAiCatalogSnapshot: async () => gatewayState.catalog,
}));

vi.mock("~/lib/domains/ai/credentials", () => ({
  getAiProviderCredentials: async (providerId: string) =>
    gatewayState.credentialByProvider.get(providerId) ?? null,
}));

vi.mock("~/lib/domains/ai/openai-oauth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../openai-oauth")>();
  return {
    ...actual,
    getFreshOpenAiOAuthCredential: async (oauth: unknown) => oauth,
  };
});

vi.mock("~/lib/domains/ai/health", () => ({
  getAiProviderHealthSnapshot: async (providerId: string) =>
    gatewayState.healthByProvider.get(providerId) ?? null,
  setAiProviderHealthSnapshot: async (snapshot: AiHealthStore["providers"][string]) => {
    gatewayState.healthByProvider.set(snapshot.providerId, snapshot);
  },
}));

vi.mock("~/lib/domains/ai/runtime/healthcheck", () => ({
  fetchWithTimeout: async () => {
    throw new Error("Unexpected health fetch.");
  },
  probeHttpEndpoint: async () => false,
}));

vi.mock("~/lib/domains/ai/openai-compatible", () => ({
  generateWithOpenAiCompatibleProvider: async () =>
    shiftProviderResult(gatewayState.openAiCompatibleGenerateResults, "OpenAI-compatible generate"),
  translateWithOpenAiCompatibleProvider: async () =>
    shiftProviderResult(
      gatewayState.openAiCompatibleTranslateResults,
      "OpenAI-compatible translate",
    ),
}));

vi.mock("~/lib/domains/ai/runtime/model-state", () => ({
  setStoredAiProviderState: async () => undefined,
}));

vi.mock("~/lib/domains/ai/providers/ollama", () => ({
  ollamaAiProvider: {
    generate: async () =>
      shiftProviderResult(gatewayState.ollamaGenerateResults, "Ollama generate"),
    translate: async () =>
      shiftProviderResult(gatewayState.ollamaTranslateResults, "Ollama translate"),
  },
  inspectOllamaEndpoint: async () => ({
    available: false,
    baseUrl: "http://127.0.0.1:11434",
    models: [],
    message: "Unexpected Ollama inspection.",
  }),
}));

vi.mock("~/lib/domains/ai/runtime/webllm-runtime", () => ({
  getWebLlmProviderState: async (modelId: string) => ({
    available: true,
    status: "ready",
    modelId,
    message: "ready",
  }),
  generateWithWebLlmRuntime: async () =>
    shiftProviderResult(gatewayState.webllmGenerateResults, "WebLLM generate"),
  translateWithWebLlmRuntime: async () =>
    shiftProviderResult(gatewayState.webllmTranslateResults, "WebLLM translate"),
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

function createSettings(ai: Partial<AiSettings>): AiSettings {
  return {
    smallModel: "webllm/Llama-3.2-1B-Instruct-q4f16_1-MLC",
    enabledProviders: [],
    disabledProviders: [],
    providerOverrides: {},
    customProviders: {},
    retryCount: 2,
    timeoutMs: 1_500,
    catalogMaxAgeHours: 24,
    ...ai,
  };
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
    gatewayState.settings = createSettings({});
    gatewayState.catalog = {
      source: "network",
      updatedAt: new Date().toISOString(),
      providers: {
        openai: createProvider("openai", ["gpt-4.1-mini"]),
        anthropic: createProvider("anthropic", ["claude-3.5-haiku"]),
        ollama: createProvider("ollama", ["llama3.2:3b"]),
        webllm: createProvider("webllm", ["Llama-3.2-1B-Instruct-q4f16_1-MLC"]),
        lmstudio: createProvider("lmstudio", ["qwen2.5-7b-instruct"]),
      },
    };
    gatewayState.healthByProvider = new Map(
      Object.entries(
        createReadyHealthStore(["openai", "anthropic", "ollama", "webllm", "lmstudio"]),
      ),
    );
    gatewayState.openAiCompatibleGenerateResults = [];
    gatewayState.openAiCompatibleTranslateResults = [];
    gatewayState.ollamaGenerateResults = [];
    gatewayState.ollamaTranslateResults = [];
    gatewayState.webllmGenerateResults = [];
    gatewayState.webllmTranslateResults = [];
    gatewayState.credentialByProvider = new Map();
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
    gatewayState.openAiCompatibleTranslateResults = [
      {
        text: "你好",
        providerId: "openai",
        model: "gpt-4.1-mini",
      },
    ];

    const result = await translateWithResolvedAiProvider(
      {
        sourceLang: "en",
        targetLang: "zh",
        text: "hello",
      },
      resolved,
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
    gatewayState.openAiCompatibleTranslateResults = [
      new Error("network timeout"),
      {
        text: "你好",
        providerId: "openai",
        model: "gpt-4.1-mini",
      },
    ];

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

    expect(result).toEqual(
      expect.objectContaining({
        providerId: "openai",
        modelId: "gpt-4.1-mini",
        text: "你好",
      }),
    );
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
    gatewayState.ollamaTranslateResults = [
      {
        text: "你好",
        providerId: "ollama",
        model: "llama3.2:3b",
      },
    ];

    const result = await translateWithResolvedAiProvider(
      {
        sourceLang: "en",
        targetLang: "zh",
        text: "hello",
      },
      resolved,
      {
        retryCount: settings.retryCount,
      },
    );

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
  });

  it("resolves OpenAI OAuth through the Codex backend path without API key headers", async () => {
    gatewayState.credentialByProvider.set("openai", {
      apiKey: "sk-openai",
      oauth: {
        provider: "openai",
        accessToken: "oauth-token",
        refreshToken: "refresh-token",
        expiresAt: "2026-05-31T00:00:00.000Z",
        accountId: "account-123",
      },
      authMode: "oauth",
    });

    const resolved = await resolveAiProviderExecutionConfig(
      {
        providerId: "openai",
        modelId: "gpt-4.1-mini",
        baseUrl: "https://api.openai.example/v1",
        transport: "http-api",
      },
      {
        task: "translation",
        settings: createSettings({}),
      },
    );

    expect(resolved).toEqual(
      expect.objectContaining({
        providerId: "openai",
        baseUrl: "https://chatgpt.com/backend-api",
        healthcheckPath: "/codex/responses",
        auth: {
          type: "openai-oauth",
          accessToken: "oauth-token",
          refreshToken: "refresh-token",
          expiresAt: "2026-05-31T00:00:00.000Z",
          accountId: "account-123",
        },
      }),
    );
    expect(resolved.headers?.Authorization).toBeUndefined();
  });
});
