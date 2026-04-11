import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getSettings: vi.fn(),
  setStoredAiProviderState: vi.fn(),
}));

vi.mock("~/lib/storage/settings", () => ({
  getSettings: mocks.getSettings,
}));

vi.mock("~/lib/ai/runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

import { gatewayAiProvider } from "./gateway";

describe("gateway ai provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSettings.mockResolvedValue({
      providerSettings: {
        gateway: {
          enabled: false,
          transport: "http-api",
          baseUrl: "",
          model: "",
        },
      },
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
