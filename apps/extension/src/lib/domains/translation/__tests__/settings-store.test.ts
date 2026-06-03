import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  settingsGetValue: vi.fn(),
  settingsSetValue: vi.fn(),
}));

vi.mock("~/lib/platform/storage/items", () => ({
  STORAGE_ITEMS: {
    settings: {
      getValue: mocks.settingsGetValue,
      setValue: mocks.settingsSetValue,
    },
  },
}));

import {
  DEFAULT_TRANSLATION_SETTINGS,
  getTranslationSettings,
  setFallbackProviderConfig,
  setSelectedFallbackModel,
  setSelectedFallbackProvider,
} from "../settings-store";

describe("translation settings store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.settingsGetValue.mockResolvedValue(null);
    mocks.settingsSetValue.mockResolvedValue(undefined);
  });

  it("includes fallback translation defaults", async () => {
    const settings = await getTranslationSettings();

    expect(settings.fallbackTranslation).toEqual(DEFAULT_TRANSLATION_SETTINGS.fallbackTranslation);
    expect(settings.fallbackTranslation.selection.selectedProviderId).toBe("wasm-nmt");
    expect(settings.fallbackTranslation).not.toHaveProperty("mode");
  });

  it("sets selectedProviderId", async () => {
    await setSelectedFallbackProvider("webllm");

    expect(mocks.settingsSetValue).toHaveBeenCalledWith(
      expect.objectContaining({
        fallbackTranslation: expect.objectContaining({
          selection: expect.objectContaining({
            selectedProviderId: "webllm",
          }),
        }),
      }),
    );
  });

  it("sets selectedModel", async () => {
    await setSelectedFallbackModel("llama3.2:latest");

    expect(mocks.settingsSetValue).toHaveBeenCalledWith(
      expect.objectContaining({
        fallbackTranslation: expect.objectContaining({
          selection: expect.objectContaining({
            selectedModel: "llama3.2:latest",
          }),
        }),
      }),
    );
  });

  it("sets provider config", async () => {
    await setFallbackProviderConfig("gateway", {
      enabled: true,
      baseUrl: "https://gateway.example.com/v1",
      model: "gpt-4.1-mini",
    });

    expect(mocks.settingsSetValue).toHaveBeenCalledWith(
      expect.objectContaining({
        fallbackTranslation: expect.objectContaining({
          providerConfigs: expect.objectContaining({
            gateway: expect.objectContaining({
              baseUrl: "https://gateway.example.com/v1",
              model: "gpt-4.1-mini",
            }),
          }),
        }),
      }),
    );
  });
});
