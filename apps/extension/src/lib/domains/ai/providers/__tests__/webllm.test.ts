import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getTranslationSettings: vi.fn(),
  setPreferredWebllmModel: vi.fn(),
  setStoredAiProviderState: vi.fn(),
  unloadWebLlmRuntime: vi.fn(),
  unloadWebLlmHost: vi.fn(),
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getTranslationSettings: mocks.getTranslationSettings,
  setPreferredWebllmModel: mocks.setPreferredWebllmModel,
}));

vi.mock("~/lib/domains/ai/runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

vi.mock("~/lib/domains/ai/runtime/webllm-runtime", () => ({
  unloadWebLlmRuntime: mocks.unloadWebLlmRuntime,
}));

vi.mock("~/lib/domains/ai/runtime/webllm-offscreen-host", () => ({
  unloadWebLlmHost: mocks.unloadWebLlmHost,
}));

import { webLlmAiProvider } from "../webllm";

describe("webLlmAiProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTranslationSettings.mockResolvedValue({
      webllmEnabled: false,
      preferredWebllmModel: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      webllmAutoWarmup: false,
    });
  });

  it("persists model changes while WebLLM is disabled without touching the runtime", async () => {
    await webLlmAiProvider.switchModel("SmolLM2-360M-Instruct-q4f16_1-MLC");

    expect(mocks.setPreferredWebllmModel).toHaveBeenCalledWith("SmolLM2-360M-Instruct-q4f16_1-MLC");
    expect(mocks.unloadWebLlmRuntime).not.toHaveBeenCalled();
    expect(mocks.unloadWebLlmHost).not.toHaveBeenCalled();
  });
});
