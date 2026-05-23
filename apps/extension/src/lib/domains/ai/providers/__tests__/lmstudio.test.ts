import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getProviderSettingsEntry: vi.fn(),
  getTranslationSettings: vi.fn(),
  probeHttpEndpoint: vi.fn(),
  setStoredAiProviderState: vi.fn(),
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
  getTranslationSettings: mocks.getTranslationSettings,
}));

vi.mock("../../runtime/healthcheck", () => {
  return {
    normalizeBaseUrl: (baseUrl?: string, fallback = "http://127.0.0.1:11434") =>
      (baseUrl || fallback).replace(/\/+$/, ""),
    probeHttpEndpoint: mocks.probeHttpEndpoint,
  };
});

vi.mock("../../runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

import { DEFAULT_LM_STUDIO_BASE_URL, lmStudioAiProvider } from "../lmstudio";

describe("lmstudio ai provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTranslationSettings.mockResolvedValue({
      fallbackTranslation: {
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
      return settings.fallbackTranslation.providerConfigs[providerId] ?? {};
    });
    mocks.probeHttpEndpoint.mockResolvedValue(false);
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

    expect(status.available).toBe(false);
    expect(status.status).toBe("offline");
    expect(status.message).toContain(DEFAULT_LM_STUDIO_BASE_URL);
  });
});
