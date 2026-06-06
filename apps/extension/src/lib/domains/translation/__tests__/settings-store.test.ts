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
  normalizeTranslationSettings,
  setFallbackProviderConfig,
  setProviderBaseUrl,
  setProviderEnabled,
  setProviderModel,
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
    expect(settings).not.toHaveProperty("ollamaBaseUrl");
    expect(settings).not.toHaveProperty("preferredOllamaModel");
    expect(settings).not.toHaveProperty("ollamaAutoDetect");
    expect(settings).not.toHaveProperty("webllmEnabled");
    expect(settings).not.toHaveProperty("webllmAutoWarmup");
    expect(settings).not.toHaveProperty("preferredWebllmModel");
    expect(settings).not.toHaveProperty("wasmNmtEnabled");
    expect(settings).not.toHaveProperty("wasmNmtAutoInitialize");
  });

  it("ignores legacy translation provider projection fields instead of migrating them", () => {
    const settings = normalizeTranslationSettings({
      ollamaBaseUrl: "http://legacy-ollama:11434",
      preferredOllamaModel: "legacy-ollama",
      webllmEnabled: false,
      webllmAutoWarmup: true,
      preferredWebllmModel: "legacy-webllm",
      wasmNmtEnabled: false,
      wasmNmtAutoInitialize: true,
    } as unknown as Parameters<typeof normalizeTranslationSettings>[0]);

    expect(settings).toEqual({
      fallbackTranslation: DEFAULT_TRANSLATION_SETTINGS.fallbackTranslation,
    });
    expect(settings.fallbackTranslation.providerConfigs.ollama?.baseUrl).not.toBe(
      "http://legacy-ollama:11434",
    );
    expect(settings.fallbackTranslation.providerConfigs.webllm?.model).not.toBe("legacy-webllm");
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

  it("sets provider enabled in providerConfigs without requiring provider selection", async () => {
    await setProviderEnabled("webllm", true);

    expect(mocks.settingsSetValue).toHaveBeenCalledWith(
      expect.objectContaining({
        fallbackTranslation: expect.objectContaining({
          selection: expect.objectContaining({
            selectedProviderId: "wasm-nmt",
          }),
          providerConfigs: expect.objectContaining({
            webllm: expect.objectContaining({
              enabled: true,
            }),
          }),
        }),
      }),
    );
  });

  it("writes provider config without legacy projection fields", async () => {
    await setProviderBaseUrl("ollama", "http://127.0.0.1:11435");
    await setProviderModel("webllm", "Qwen2.5-1.5B-Instruct-q4f16_1-MLC");
    await setProviderEnabled("wasm-nmt", false);

    for (const [storedSettings] of mocks.settingsSetValue.mock.calls) {
      expect(storedSettings).not.toHaveProperty("ollamaBaseUrl");
      expect(storedSettings).not.toHaveProperty("preferredOllamaModel");
      expect(storedSettings).not.toHaveProperty("webllmEnabled");
      expect(storedSettings).not.toHaveProperty("preferredWebllmModel");
      expect(storedSettings).not.toHaveProperty("wasmNmtEnabled");
      expect(storedSettings).not.toHaveProperty("wasmNmtAutoInitialize");
    }
  });
});
