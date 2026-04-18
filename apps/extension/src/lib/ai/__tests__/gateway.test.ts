import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { ExtensionSettings } from "~/lib/storage/settings";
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
}));

vi.mock("~/lib/storage/settings", () => ({
  getSettings: mocks.getSettings,
}));

vi.mock("~/lib/ai/catalog", () => ({
  getAiCatalogSnapshot: mocks.getAiCatalogSnapshot,
}));

vi.mock("~/lib/ai/credentials", () => ({
  getAiProviderCredentials: mocks.getAiProviderCredentials,
}));

vi.mock("~/lib/ai/health", () => ({
  getAiProviderHealthSnapshot: mocks.getAiProviderHealthSnapshot,
  setAiProviderHealthSnapshot: mocks.setAiProviderHealthSnapshot,
}));

vi.mock("~/lib/ai/runtime/healthcheck", () => ({
  fetchWithTimeout: mocks.fetchWithTimeout,
  probeHttpEndpoint: mocks.probeHttpEndpoint,
}));

vi.mock("~/lib/ai/openai-compatible", () => ({
  generateWithOpenAiCompatibleProvider: mocks.generateWithOpenAiCompatibleProvider,
  translateWithOpenAiCompatibleProvider: mocks.translateWithOpenAiCompatibleProvider,
}));

vi.mock("~/lib/ai/runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

vi.mock("~/lib/ai/providers/ollama", () => ({
  ollamaAiProvider: {
    generate: vi.fn(),
    translate: vi.fn(),
  },
  inspectOllamaEndpoint: mocks.inspectOllamaEndpoint,
}));

vi.mock("~/lib/ai/providers/webllm", () => ({
  webLlmAiProvider: {
    getStatus: vi.fn(),
    generate: vi.fn(),
    translate: vi.fn(),
  },
}));

vi.mock("~/lib/ai/model-ref", () => ({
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

import { inspectAiGatewayCandidates } from "../gateway";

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
      model: "openai/gpt-4.1-mini",
      smallModel: "webllm/Llama-3.2-1B-Instruct-q4f16_1-MLC",
      fallbackModels: [],
      enabledProviders: [],
      disabledProviders: [],
      providerOverrides: {},
      customProviders: {},
      retryCount: 2,
      timeoutMs: 1_500,
      catalogMaxAgeHours: 24,
      ...ai,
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

describe("ai gateway candidate resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAiProviderCredentials.mockResolvedValue(null);
    mocks.getAiProviderHealthSnapshot.mockImplementation(async (providerId: string) => {
      return (
        createReadyHealthStore(["openai", "anthropic", "ollama", "webllm"])[providerId] ?? null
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
      },
    });
  });

  it("uses smallModel first for structured detection and then falls back to the default model chain", async () => {
    const settings = createSettings({
      model: "openai/gpt-4.1-mini",
      smallModel: "anthropic/claude-3.5-haiku",
      fallbackModels: ["ollama/llama3.2:3b"],
    });

    const candidates = await inspectAiGatewayCandidates({
      task: "structured-detection",
      settings,
    });

    expect(candidates.map((candidate) => candidate.modelRef)).toEqual([
      "anthropic/claude-3.5-haiku",
      "openai/gpt-4.1-mini",
      "ollama/llama3.2:3b",
    ]);
  });

  it("lets disabled providers override the enabled allowlist", async () => {
    const settings = createSettings({
      model: "anthropic/claude-3.5-haiku",
      fallbackModels: ["openai/gpt-4.1-mini"],
      enabledProviders: ["anthropic", "openai"],
      disabledProviders: ["anthropic"],
    });

    const candidates = await inspectAiGatewayCandidates({
      task: "translation",
      settings,
    });

    expect(candidates.map((candidate) => candidate.modelRef)).toEqual(["openai/gpt-4.1-mini"]);
  });
});
