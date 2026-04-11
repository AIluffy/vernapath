import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { AiProvider } from "~/lib/ai/types";
import { dispatchAiTranslate, dispatchAiTranslateBatch } from "./dispatcher";

const mocks = vi.hoisted(() => ({
  getAiProviderById: vi.fn(),
  getSettings: vi.fn(),
  generateWithWebLlmHost: vi.fn(),
  getWebLlmHostState: vi.fn(),
  initializeWebLlmHost: vi.fn(),
  warmupWebLlmHost: vi.fn(),
}));

vi.mock("~/lib/ai/registry", () => ({
  getAiProviderById: mocks.getAiProviderById,
}));

vi.mock("~/lib/storage/settings", () => ({
  getSettings: mocks.getSettings,
}));

vi.mock("~/lib/ai/runtime/webllm-offscreen-host", () => ({
  generateWithWebLlmHost: mocks.generateWithWebLlmHost,
  getWebLlmHostState: mocks.getWebLlmHostState,
  initializeWebLlmHost: mocks.initializeWebLlmHost,
  warmupWebLlmHost: mocks.warmupWebLlmHost,
}));

vi.mock("~/lib/ai/runtime/webllm-runtime", () => ({
  getWebLlmRuntimeMessage: vi.fn(() => "WebLLM ready."),
}));

function createProvider(): AiProvider {
  return {
    id: "ollama",
    isAvailable: vi.fn(async () => true),
    getStatus: vi.fn(async () => ({
      id: "ollama" as const,
      status: "ready" as const,
      available: true,
      message: "ready",
      modelId: "llama3.2:3b",
      updatedAt: Date.now(),
    })),
    ensureReady: vi.fn(async () => undefined),
    generate: vi.fn(async () => ({
      text: "generated",
      providerId: "ollama" as const,
      model: "llama3.2:3b",
    })),
    translate: vi.fn(async (input) => ({
      text: `[${input.targetLang}] ${input.text}`,
      providerId: "ollama" as const,
      model: input.model,
    })),
  };
}

describe("ai dispatcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSettings.mockResolvedValue({
      ollamaBaseUrl: "http://127.0.0.1:11434",
      preferredOllamaModel: "llama3.2:3b",
      preferredWebllmModel: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
    });
  });

  it("dispatches single-text translation with preserved provider metadata", async () => {
    mocks.getAiProviderById.mockReturnValue(createProvider());

    const result = await dispatchAiTranslate({
      providerId: "ollama",
      sourceLang: "en",
      targetLang: "zh-CN",
      text: "hello",
      model: "llama3.2:3b",
      baseUrl: "http://127.0.0.1:11434",
      transport: "http-api",
    });

    expect(result.text).toBe("[zh-CN] hello");
    expect(result.execution.providerId).toBe("ollama");
    expect(result.execution.transport).toBe("http-api");
    expect(result.execution.model).toBe("llama3.2:3b");
    expect(result.execution.baseUrl).toBe("http://127.0.0.1:11434");
    expect(result.execution.host).toBe("background");
  });

  it("dispatches batch translation through the same execution contract", async () => {
    mocks.getAiProviderById.mockReturnValue(createProvider());

    const result = await dispatchAiTranslateBatch({
      providerId: "ollama",
      sourceLang: "en",
      targetLang: "fr",
      texts: ["one", "two"],
      model: "llama3.2:3b",
      baseUrl: "http://127.0.0.1:11434",
      transport: "http-api",
    });

    expect(result.texts).toEqual(["[fr] one", "[fr] two"]);
    expect(result.execution.providerId).toBe("ollama");
    expect(result.execution.transport).toBe("http-api");
    expect(result.execution.model).toBe("llama3.2:3b");
    expect(result.execution.baseUrl).toBe("http://127.0.0.1:11434");
    expect(result.execution.host).toBe("background");
  });

  it("dispatches webllm translation through the offscreen host contract", async () => {
    mocks.generateWithWebLlmHost.mockResolvedValue({
      model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      text: "[ja] hello",
      raw: { ok: true },
      state: {
        state: "ready",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        supported: true,
        host: "offscreen",
        transport: "official-engine",
        updatedAt: new Date().toISOString(),
      },
    });

    const result = await dispatchAiTranslate({
      providerId: "webllm",
      sourceLang: "en",
      targetLang: "ja",
      text: "hello",
      model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      transport: "browser-direct",
    });

    expect(mocks.generateWithWebLlmHost).toHaveBeenCalledTimes(1);
    expect(result.text).toBe("[ja] hello");
    expect(result.execution.providerId).toBe("webllm");
    expect(result.execution.transport).toBe("browser-direct");
    expect(result.execution.host).toBe("offscreen");
    expect(result.execution.model).toBe("Llama-3.2-1B-Instruct-q4f16_1-MLC");
  });
});
