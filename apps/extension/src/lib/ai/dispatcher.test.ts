import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { AiProvider } from "~/lib/ai/types";
import { dispatchAiTranslate, dispatchAiTranslateBatch } from "./dispatcher";

const mocks = vi.hoisted(() => ({
  getAiProviderById: vi.fn(),
  getSettings: vi.fn(),
}));

vi.mock("~/lib/ai/registry", () => ({
  getAiProviderById: mocks.getAiProviderById,
}));

vi.mock("~/lib/storage/settings", () => ({
  getSettings: mocks.getSettings,
}));

function createProvider(
  providerId: "ollama" | "webllm" | "gateway" | "lmstudio" = "ollama",
): AiProvider {
  const defaultModelByProvider = {
    ollama: "llama3.2:3b",
    webllm: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
    gateway: "openai/gpt-4.1-mini",
    lmstudio: "qwen2.5-7b-instruct",
  } as const;

  return {
    id: providerId,
    isAvailable: vi.fn(async () => true),
    getStatus: vi.fn(async () => ({
      id: providerId,
      status: "ready" as const,
      available: true,
      message: "ready",
      modelId: defaultModelByProvider[providerId],
      updatedAt: Date.now(),
    })),
    ensureReady: vi.fn(async () => undefined),
    generate: vi.fn(async () => ({
      text: "generated",
      providerId,
      model: defaultModelByProvider[providerId],
    })),
    translate: vi.fn(async (input) => ({
      text: `[${input.targetLang}] ${input.text}`,
      providerId,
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
      providerSettings: {
        gateway: {
          enabled: false,
          transport: "http-api",
          baseUrl: "https://gateway.example.com/v1",
          model: "openai/gpt-4.1-mini",
        },
        lmstudio: {
          enabled: false,
          transport: "http-api",
          baseUrl: "http://localhost:1234/v1",
          model: "qwen2.5-7b-instruct",
        },
      },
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
    const provider = createProvider("webllm");
    mocks.getAiProviderById.mockReturnValue(provider);

    const result = await dispatchAiTranslate({
      providerId: "webllm",
      sourceLang: "en",
      targetLang: "ja",
      text: "hello",
      model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      transport: "browser-direct",
    });

    expect(result.text).toBe("[ja] hello");
    expect(result.execution.providerId).toBe("webllm");
    expect(result.execution.transport).toBe("browser-direct");
    expect(result.execution.host).toBe("offscreen");
    expect(result.execution.model).toBe("Llama-3.2-1B-Instruct-q4f16_1-MLC");
    expect(provider.ensureReady).toHaveBeenCalledWith(
      expect.objectContaining({
        currentHost: "offscreen",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      }),
    );
    expect(provider.translate).toHaveBeenCalledWith(
      expect.objectContaining({
        currentHost: "offscreen",
        targetLang: "ja",
      }),
    );
  });

  it("dispatches gateway translation through the background http-api contract", async () => {
    const provider = createProvider("gateway");
    mocks.getAiProviderById.mockReturnValue(provider);

    const result = await dispatchAiTranslate({
      providerId: "gateway",
      sourceLang: "en",
      targetLang: "de",
      text: "hello",
    });

    expect(result.text).toBe("[de] hello");
    expect(result.execution.providerId).toBe("gateway");
    expect(result.execution.transport).toBe("http-api");
    expect(result.execution.host).toBe("background");
    expect(result.execution.baseUrl).toBe("https://gateway.example.com/v1");
    expect(result.execution.model).toBe("openai/gpt-4.1-mini");
    expect(provider.ensureReady).toHaveBeenCalledWith(
      expect.objectContaining({
        currentHost: "background",
        transport: "http-api",
        baseUrl: "https://gateway.example.com/v1",
        model: "openai/gpt-4.1-mini",
      }),
    );
  });

  it("dispatches lmstudio translation through the background http-api contract", async () => {
    const provider = createProvider("lmstudio");
    mocks.getAiProviderById.mockReturnValue(provider);

    const result = await dispatchAiTranslate({
      providerId: "lmstudio",
      sourceLang: "en",
      targetLang: "es",
      text: "hello",
    });

    expect(result.text).toBe("[es] hello");
    expect(result.execution.providerId).toBe("lmstudio");
    expect(result.execution.transport).toBe("http-api");
    expect(result.execution.host).toBe("background");
    expect(result.execution.baseUrl).toBe("http://localhost:1234/v1");
    expect(result.execution.model).toBe("qwen2.5-7b-instruct");
    expect(provider.ensureReady).toHaveBeenCalledWith(
      expect.objectContaining({
        currentHost: "background",
        transport: "http-api",
        baseUrl: "http://localhost:1234/v1",
        model: "qwen2.5-7b-instruct",
      }),
    );
  });
});
