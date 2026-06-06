import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getTranslationSettings: vi.fn(),
  getProviderSettingsEntry: vi.fn(),
  retryWebLlmHostRuntime: vi.fn(),
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getTranslationSettings: mocks.getTranslationSettings,
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
}));

vi.mock("~/lib/platform/messaging/webllm-runtime-client", () => ({
  retryWebLlmHostRuntime: mocks.retryWebLlmHostRuntime,
}));

import { retryWebLlmOffscreenRuntime } from "../webllm-actions";

describe("WebLLM observability actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTranslationSettings.mockResolvedValue({
      fallbackTranslation: {
        providerConfigs: {
          webllm: {
            model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
          },
        },
      },
    });
    mocks.getProviderSettingsEntry.mockImplementation((settings, providerId) => {
      return settings.fallbackTranslation.providerConfigs[providerId];
    });
  });

  it("retries WebLLM through the dedicated offscreen retry task", async () => {
    await retryWebLlmOffscreenRuntime();

    expect(mocks.retryWebLlmHostRuntime).toHaveBeenCalledWith("SmolLM2-360M-Instruct-q4f16_1-MLC");
  });
});
