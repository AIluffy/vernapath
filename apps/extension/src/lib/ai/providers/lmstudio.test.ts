import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getSettings: vi.fn(),
  probeHttpEndpoint: vi.fn(),
  setStoredAiProviderState: vi.fn(),
}));

vi.mock("~/lib/storage/settings", () => ({
  getSettings: mocks.getSettings,
}));

vi.mock("~/lib/ai/runtime/healthcheck", async () => {
  const actual = await vi.importActual<typeof import("~/lib/ai/runtime/healthcheck")>(
    "~/lib/ai/runtime/healthcheck",
  );

  return {
    ...actual,
    probeHttpEndpoint: mocks.probeHttpEndpoint,
  };
});

vi.mock("~/lib/ai/runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

import { DEFAULT_LM_STUDIO_BASE_URL, lmStudioAiProvider } from "./lmstudio";

describe("lmstudio ai provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSettings.mockResolvedValue({
      providerSettings: {
        lmstudio: {
          enabled: false,
          transport: "http-api",
          baseUrl: "",
          model: "",
        },
      },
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
