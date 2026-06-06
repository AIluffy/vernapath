import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getTranslationSettings: vi.fn(),
  getProviderSettingsEntry: vi.fn(),
  setProviderModel: vi.fn(),
  setStoredAiProviderState: vi.fn(),
  unloadWebLlmRuntime: vi.fn(),
  unloadWebLlmHost: vi.fn(),
  generateWithWebLlmHost: vi.fn(),
  getWebLlmRuntimeMessage: vi.fn(),
  getBrowserAiGeminiNanoRuntimeState: vi.fn(),
  generateWithBrowserAiGeminiNano: vi.fn(),
  translateWithBrowserAiGeminiNano: vi.fn(),
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getTranslationSettings: mocks.getTranslationSettings,
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
  setProviderModel: mocks.setProviderModel,
}));

vi.mock("~/lib/domains/ai/runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

vi.mock("~/lib/domains/ai/runtime/webllm-runtime", () => ({
  unloadWebLlmRuntime: mocks.unloadWebLlmRuntime,
  getWebLlmRuntimeMessage: mocks.getWebLlmRuntimeMessage,
}));

vi.mock("~/lib/domains/ai/runtime/webllm-offscreen-host", () => ({
  unloadWebLlmHost: mocks.unloadWebLlmHost,
  generateWithWebLlmHost: mocks.generateWithWebLlmHost,
}));

vi.mock("~/lib/domains/ai/runtime/browser-ai-gemini-nano", () => ({
  getBrowserAiGeminiNanoRuntimeState: mocks.getBrowserAiGeminiNanoRuntimeState,
  generateWithBrowserAiGeminiNano: mocks.generateWithBrowserAiGeminiNano,
  translateWithBrowserAiGeminiNano: mocks.translateWithBrowserAiGeminiNano,
}));

import { webLlmAiProvider } from "../webllm";

function createTranslationSettings({
  enabled = true,
  model = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  loadPolicy = "manual",
}: {
  enabled?: boolean;
  model?: string;
  loadPolicy?: "manual" | "eager";
}) {
  return {
    fallbackTranslation: {
      selection: {
        selectedProviderId: "webllm",
      },
      providerConfigs: {
        webllm: {
          enabled,
          model,
          loadPolicy,
        },
      },
    },
  };
}

function getWebLlmProviderTaskRunner() {
  if (!webLlmAiProvider.runTask) {
    throw new Error("WebLLM provider task runner is not registered.");
  }

  return webLlmAiProvider.runTask;
}

describe("webLlmAiProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getWebLlmRuntimeMessage.mockReturnValue("WebLLM ready.");
    mocks.getBrowserAiGeminiNanoRuntimeState.mockResolvedValue({
      state: "ready",
      model: "gemini-nano",
      supported: true,
      host: "offscreen",
      transport: "external",
      updatedAt: "2026-06-02T00:00:00.000Z",
    });
    mocks.generateWithBrowserAiGeminiNano.mockResolvedValue({
      text: "bonjour",
      providerId: "webllm",
      model: "gemini-nano",
      raw: {},
    });
    mocks.translateWithBrowserAiGeminiNano.mockResolvedValue({
      text: "bonjour",
      providerId: "webllm",
      model: "gemini-nano",
    });
    mocks.getTranslationSettings.mockResolvedValue(
      createTranslationSettings({
        enabled: false,
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      }),
    );
    mocks.getProviderSettingsEntry.mockImplementation(
      (settings: ReturnType<typeof createTranslationSettings>, providerId: "webllm") =>
        settings.fallbackTranslation.providerConfigs[providerId],
    );
  });

  it("persists model changes while WebLLM is disabled without touching the runtime", async () => {
    await webLlmAiProvider.switchModel("SmolLM2-360M-Instruct-q4f16_1-MLC");

    expect(mocks.setProviderModel).toHaveBeenCalledWith(
      "webllm",
      "SmolLM2-360M-Instruct-q4f16_1-MLC",
    );
    expect(mocks.unloadWebLlmRuntime).not.toHaveBeenCalled();
    expect(mocks.unloadWebLlmHost).not.toHaveBeenCalled();
  });

  it("passes the configured translation prompt to the offscreen WebLLM host", async () => {
    mocks.getTranslationSettings.mockResolvedValue(
      createTranslationSettings({
        model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
      }),
    );
    mocks.generateWithWebLlmHost.mockResolvedValue({
      text: "bonjour",
      model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
      raw: {},
      state: {
        state: "ready",
        model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        supported: true,
        host: "offscreen",
        transport: "official-engine",
        updatedAt: "2026-06-02T00:00:00.000Z",
      },
    });

    await expect(
      webLlmAiProvider.translate({
        sourceLang: "en",
        targetLang: "fr",
        text: "hello",
        prompt: "Translate tersely.",
        currentHost: "offscreen",
      }),
    ).resolves.toEqual({
      text: "bonjour",
      providerId: "webllm",
      model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    });

    expect(mocks.generateWithWebLlmHost).toHaveBeenCalledWith(
      {
        system: expect.stringContaining("Translate tersely."),
        prompt: "hello",
        model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
      },
      "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    );
    const request = mocks.generateWithWebLlmHost.mock.calls[0]?.[0] as {
      system?: string;
      prompt?: string;
    };
    expect(request.system).toContain("Target language: fr.");
    expect(request.system).toContain("Source language: en.");
    expect(request.system).toContain("Translate only the user message.");
    expect(request.system).not.toContain("Additional user instruction");
    expect(request.prompt).not.toContain("Target language");
    expect(request.prompt).not.toContain("Source language");
  });

  it("uses Browser AI Gemini Nano without invoking the WebLLM host", async () => {
    mocks.getTranslationSettings.mockResolvedValue(
      createTranslationSettings({
        model: "gemini-nano",
      }),
    );

    await expect(
      webLlmAiProvider.translate({
        sourceLang: "en",
        targetLang: "fr",
        text: "hello",
        prompt: "Translate tersely.",
        currentHost: "offscreen",
      }),
    ).resolves.toEqual({
      text: "bonjour",
      providerId: "webllm",
      model: "gemini-nano",
    });

    expect(mocks.generateWithWebLlmHost).not.toHaveBeenCalled();
    expect(mocks.translateWithBrowserAiGeminiNano).toHaveBeenCalledWith({
      sourceLang: "en",
      targetLang: "fr",
      text: "hello",
      prompt: "Translate tersely.",
      currentHost: "offscreen",
    });
  });

  it("uses Browser AI Gemini Nano for generate calls before falling back to WebLLM runtime", async () => {
    mocks.getTranslationSettings.mockResolvedValue(
      createTranslationSettings({
        model: "gemini-nano",
      }),
    );

    await expect(
      webLlmAiProvider.generate({
        prompt: "hello",
        currentHost: "offscreen",
      }),
    ).resolves.toEqual({
      text: "bonjour",
      providerId: "webllm",
      model: "gemini-nano",
      raw: {},
    });

    expect(mocks.generateWithWebLlmHost).not.toHaveBeenCalled();
    expect(mocks.generateWithBrowserAiGeminiNano).toHaveBeenCalledWith({
      prompt: "hello",
      currentHost: "offscreen",
    });
  });

  it("treats downloadable Chrome embedded Gemini Nano as route-ready", async () => {
    mocks.getBrowserAiGeminiNanoRuntimeState.mockResolvedValue({
      state: "ready",
      model: "gemini-nano",
      supported: true,
      host: "offscreen",
      transport: "external",
      progressLabel: "Chrome embedded Gemini Nano is available and may be downloaded on first use.",
      updatedAt: "2026-06-02T00:00:00.000Z",
    });
    mocks.getTranslationSettings.mockResolvedValue(
      createTranslationSettings({
        model: "gemini-nano",
      }),
    );

    const status = await getWebLlmProviderTaskRunner()({
      task: "provider.get-status",
      currentHost: "offscreen",
    });

    expect(status).toEqual(
      expect.objectContaining({
        id: "webllm",
        status: "ready",
        available: true,
        modelId: "gemini-nano",
        message: "Chrome embedded Gemini Nano is available and may be downloaded on first use.",
      }),
    );
    expect(mocks.getWebLlmRuntimeMessage).not.toHaveBeenCalled();
    expect(mocks.setStoredAiProviderState).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "ready",
        available: true,
        modelId: "gemini-nano",
      }),
    );
  });

  it("keeps Browser AI Gemini Nano route-ready when preflight reports unavailable", async () => {
    mocks.getBrowserAiGeminiNanoRuntimeState.mockResolvedValue({
      state: "ready",
      model: "gemini-nano",
      supported: true,
      host: "offscreen",
      transport: "external",
      progressLabel:
        "Chrome embedded Gemini Nano will be invoked through browserAI(); Browser AI preflight reported unavailable.",
      updatedAt: "2026-06-02T00:00:00.000Z",
    });
    mocks.getTranslationSettings.mockResolvedValue(
      createTranslationSettings({
        model: "gemini-nano",
      }),
    );

    const status = await getWebLlmProviderTaskRunner()({
      task: "provider.get-status",
      currentHost: "offscreen",
    });

    expect(status).toEqual(
      expect.objectContaining({
        id: "webllm",
        status: "ready",
        available: true,
        modelId: "gemini-nano",
        message:
          "Chrome embedded Gemini Nano will be invoked through browserAI(); Browser AI preflight reported unavailable.",
      }),
    );
    expect(mocks.getWebLlmRuntimeMessage).not.toHaveBeenCalled();
  });

  it("reports Prompt API absence without falling back to the WebGPU WebLLM message", async () => {
    mocks.getBrowserAiGeminiNanoRuntimeState.mockResolvedValue({
      state: "unsupported",
      model: "gemini-nano",
      supported: false,
      host: "offscreen",
      transport: "external",
      lastError: "Chrome embedded Gemini Nano is not exposed in this browser context.",
      updatedAt: "2026-06-02T00:00:00.000Z",
    });
    mocks.getTranslationSettings.mockResolvedValue(
      createTranslationSettings({
        model: "gemini-nano",
      }),
    );

    const status = await getWebLlmProviderTaskRunner()({
      task: "provider.get-status",
      currentHost: "offscreen",
    });

    expect(status.status).toBe("unsupported");
    expect(status.available).toBe(false);
    expect(status.modelId).toBe("gemini-nano");
    expect(status.message).toContain("Chrome embedded Gemini Nano");
    expect(status.message).not.toContain("WebGPU");
    expect(mocks.getWebLlmRuntimeMessage).not.toHaveBeenCalled();
  });
});
