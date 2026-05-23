import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getProviderSettingsEntry: vi.fn(),
  getTranslationSettings: vi.fn(),
  getAiProviderCredentials: vi.fn(),
  inspectOllamaEndpoint: vi.fn(),
}));

vi.mock("~/lib/domains/ai/credentials", () => ({
  getAiProviderCredentials: mocks.getAiProviderCredentials,
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
  getTranslationSettings: mocks.getTranslationSettings,
}));

vi.mock("~/lib/domains/ai/providers/ollama", () => ({
  inspectOllamaEndpoint: mocks.inspectOllamaEndpoint,
}));

import { handleProviderModelsBackgroundMessage } from "../background/provider-models";

describe("provider model background messages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTranslationSettings.mockResolvedValue({
      ollamaBaseUrl: "http://localhost:11434",
      fallbackTranslation: {
        providerConfigs: {
          lmstudio: {
            baseUrl: "http://localhost:1234/v1",
          },
        },
      },
    });
    mocks.getProviderSettingsEntry.mockImplementation((settings, providerId) => {
      return settings.fallbackTranslation.providerConfigs[providerId] ?? {};
    });
    mocks.getAiProviderCredentials.mockResolvedValue(null);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({
        ok: url === "http://localhost:1234/api/v1/models",
        json: async () => ({
          models: [
            {
              type: "llm",
              key: "qwen2.5-7b-instruct",
              display_name: "Qwen 2.5 7B Instruct",
            },
            {
              type: "embedding",
              key: "text-embedding-nomic-embed-text-v1.5-embedding",
              display_name: "Nomic Embed Text v1.5",
            },
            {
              type: "llm",
              key: "deepseek-r1-distill-qwen-7b",
              display_name: "DeepSeek R1 Distill Qwen 7B",
            },
          ],
        }),
      })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads LM Studio model options from the configured local models endpoint", async () => {
    const response = await handleProviderModelsBackgroundMessage({
      type: "provider.models",
      payload: {
        providerId: "lmstudio",
      },
    });

    expect(fetch).toHaveBeenCalledWith(
      "http://localhost:1234/api/v1/models",
      expect.objectContaining({ method: "GET" }),
    );
    expect(mocks.inspectOllamaEndpoint).not.toHaveBeenCalled();
    expect(response).toEqual({
      ok: true,
      type: "provider.models",
      data: {
        providerId: "lmstudio",
        models: ["qwen2.5-7b-instruct", "deepseek-r1-distill-qwen-7b"],
        detectedModel: "qwen2.5-7b-instruct",
      },
    });
  });

  it("sends the stored LM Studio bearer token when loading model options", async () => {
    mocks.getAiProviderCredentials.mockResolvedValue({
      apiKey: "local-token",
    });

    await handleProviderModelsBackgroundMessage({
      type: "provider.models",
      payload: {
        providerId: "lmstudio",
      },
    });

    expect(fetch).toHaveBeenCalledWith(
      "http://localhost:1234/api/v1/models",
      expect.objectContaining({
        headers: {
          Authorization: "Bearer local-token",
        },
        method: "GET",
      }),
    );
  });
});
