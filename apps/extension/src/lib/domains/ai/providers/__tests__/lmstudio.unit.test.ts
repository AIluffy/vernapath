import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  createOpenAICompatible: vi.fn(),
  generateText: vi.fn(),
  getProviderSettingsEntry: vi.fn(),
  getTranslationSettings: vi.fn(),
  logger: {
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
  readJsonWithTimeout: vi.fn(),
  setStoredAiProviderState: vi.fn(),
}));

vi.mock("@ai-sdk/openai-compatible", () => ({
  createOpenAICompatible: mocks.createOpenAICompatible,
}));

vi.mock("ai", () => ({
  generateText: mocks.generateText,
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
  getTranslationSettings: mocks.getTranslationSettings,
}));

vi.mock("../../runtime/healthcheck", () => {
  return {
    normalizeBaseUrl: (baseUrl?: string, fallback = "http://127.0.0.1:11434") =>
      (baseUrl || fallback).replace(/\/+$/, ""),
    readJsonWithTimeout: mocks.readJsonWithTimeout,
  };
});

vi.mock("../../runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => mocks.logger,
}));

import { DEFAULT_LM_STUDIO_BASE_URL, lmStudioAiProvider } from "../lmstudio";

describe("lmstudio ai provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTranslationSettings.mockResolvedValue({
      translationProvider: {
        providerConfigs: {
          lmstudio: {
            enabled: false,
            transport: "http-api",
            baseUrl: "",
            model: "",
          },
        },
      },
    });
    mocks.getProviderSettingsEntry.mockImplementation((settings, providerId) => {
      return settings.translationProvider.providerConfigs[providerId] ?? {};
    });
    mocks.readJsonWithTimeout.mockResolvedValue(null);
    mocks.createOpenAICompatible.mockReturnValue(vi.fn((modelId: string) => ({ modelId })));
    mocks.generateText.mockResolvedValue({
      text: "Bonjour",
      finishReason: "stop",
      rawFinishReason: "stop",
      usage: {
        inputTokens: 12,
        outputTokens: 2,
        totalTokens: 14,
      },
      totalUsage: {
        inputTokens: 12,
        outputTokens: 2,
        totalTokens: 14,
      },
      warnings: undefined,
      content: [{ type: "text", text: "Bonjour" }],
      request: {
        body: {
          model: "qwen2.5-7b-instruct",
          messages: [],
        },
      },
      response: {
        id: "cmpl-test",
        modelId: "qwen2.5-7b-instruct",
        headers: {
          "content-type": "application/json",
        },
        body: {
          id: "cmpl-test",
          model: "qwen2.5-7b-instruct",
          object: "chat.completion",
          choices: [
            {
              index: 0,
              finish_reason: "stop",
              message: {
                role: "assistant",
                content: "Bonjour",
              },
            },
          ],
          usage: {
            prompt_tokens: 12,
            completion_tokens: 2,
            total_tokens: 14,
          },
        },
      },
    });
  });

  it("defaults to the local endpoint and requires a model before reporting ready", async () => {
    const status = await lmStudioAiProvider.getStatus();

    expect(status.available).toBe(false);
    expect(status.status).not.toBe("ready");
    expect(status.message).toContain(DEFAULT_LM_STUDIO_BASE_URL);
    expect(status.message).toContain("model");
  });

  it("reports the default endpoint as offline when the model is configured but unreachable", async () => {
    const status = await lmStudioAiProvider.getStatus({
      model: "qwen2.5-7b-instruct",
    });

    expect(mocks.readJsonWithTimeout).toHaveBeenCalledWith(
      "http://localhost:1234/api/v1/models",
      { method: "GET" },
      undefined,
      { reportErrors: false },
    );
    expect(status.available).toBe(false);
    expect(status.status).toBe("offline");
    expect(status.message).toContain(DEFAULT_LM_STUDIO_BASE_URL);
  });

  it("uses the OpenAI-compatible endpoint when a context window is configured", async () => {
    mocks.getTranslationSettings.mockResolvedValue({
      translationProvider: {
        providerConfigs: {
          lmstudio: {
            enabled: true,
            transport: "http-api",
            baseUrl: "http://localhost:1234/api/v1",
            model: "qwen2.5-7b-instruct",
            contextWindow: 8192,
          },
        },
      },
    });
    mocks.readJsonWithTimeout.mockResolvedValueOnce({
      models: [{ key: "qwen2.5-7b-instruct", type: "llm" }],
    });

    const result = await lmStudioAiProvider.generate({
      prompt: "Translate hello",
      model: "qwen2.5-7b-instruct",
    });

    expect(result.text).toBe("Bonjour");
    expect(mocks.readJsonWithTimeout).toHaveBeenCalledTimes(1);
    expect(mocks.createOpenAICompatible).toHaveBeenCalledWith({
      name: "lmstudio",
      baseURL: "http://localhost:1234/v1",
      headers: undefined,
    });
    expect(mocks.createOpenAICompatible.mock.results[0]?.value).toHaveBeenCalledWith(
      "qwen2.5-7b-instruct",
    );
    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: { modelId: "qwen2.5-7b-instruct" },
      }),
    );
    expect(mocks.logger.info).toHaveBeenCalledWith(
      "LM Studio AI response received",
      expect.objectContaining({
        finishReason: "stop",
        responseBody: expect.objectContaining({
          choices: [
            expect.objectContaining({
              contentLength: 7,
              contentPreview: "Bonjour",
              finishReason: "stop",
            }),
          ],
          model: "qwen2.5-7b-instruct",
        }),
        textLength: 7,
        textPreview: "Bonjour",
      }),
    );
  });

  it("passes custom headers to the OpenAI-compatible provider", async () => {
    mocks.getTranslationSettings.mockResolvedValue({
      translationProvider: {
        providerConfigs: {
          lmstudio: {
            enabled: true,
            transport: "http-api",
            baseUrl: "http://localhost:1234/api/v1",
            model: "qwen2.5-7b-instruct",
          },
        },
      },
    });
    mocks.readJsonWithTimeout.mockResolvedValueOnce({
      models: [{ key: "qwen2.5-7b-instruct", type: "llm" }],
    });

    await lmStudioAiProvider.generate({
      prompt: "Translate hello",
      model: "qwen2.5-7b-instruct",
      headers: {
        Authorization: "Bearer local-token",
      },
    });

    expect(mocks.createOpenAICompatible).toHaveBeenCalledWith({
      name: "lmstudio",
      baseURL: "http://localhost:1234/v1",
      headers: {
        Authorization: "Bearer local-token",
      },
    });
  });
});
