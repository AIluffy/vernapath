import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getProviderSettingsEntry: vi.fn(),
  getTranslationSettings: vi.fn(),
  setStoredAiProviderState: vi.fn(),
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
  getTranslationSettings: mocks.getTranslationSettings,
}));

vi.mock("../../runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

import { gatewayAiProvider } from "../gateway";

describe("gateway ai provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTranslationSettings.mockResolvedValue({
      fallbackTranslation: {
        providerConfigs: {
          gateway: {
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
  });

  it("requires both base URL and model before reporting ready", async () => {
    const status = await gatewayAiProvider.getStatus();

    expect(status.available).toBe(false);
    expect(status.status).not.toBe("ready");
    expect(status.message).toContain("base URL");
    expect(status.message).toContain("model");
  });

  it("rejects readiness checks when base URL and model are missing", async () => {
    await expect(gatewayAiProvider.ensureReady?.()).rejects.toThrow(/base URL/i);
    await expect(gatewayAiProvider.ensureReady?.()).rejects.toThrow(/model/i);
  });
});
