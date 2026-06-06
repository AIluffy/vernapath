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
  setTranslationProviderConfig,
  setProviderBaseUrl,
  setProviderEnabled,
  setProviderModel,
  setActiveTranslationProviderModel,
  setActiveTranslationProvider,
} from "../settings-store";

describe("translation settings store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.settingsGetValue.mockResolvedValue(null);
    mocks.settingsSetValue.mockResolvedValue(undefined);
  });

  it("includes fallback translation defaults", async () => {
    const settings = await getTranslationSettings();

    expect(settings.translationProvider).toEqual(DEFAULT_TRANSLATION_SETTINGS.translationProvider);
    expect(settings.translationProvider.selection.activeProviderId).toBe("wasm-nmt");
    expect(settings.translationProvider).not.toHaveProperty("mode");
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
      translationProvider: DEFAULT_TRANSLATION_SETTINGS.translationProvider,
    });
    expect(settings.translationProvider.providerConfigs.ollama?.baseUrl).not.toBe(
      "http://legacy-ollama:11434",
    );
    expect(settings.translationProvider.providerConfigs.webllm?.model).not.toBe("legacy-webllm");
  });

  it("migrates old fallbackTranslation settings when reading", () => {
    const settings = normalizeTranslationSettings({
      fallbackTranslation: {
        selection: {
          selectedProviderId: "webllm",
          selectedModel: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        },
        providerConfigs: {
          webllm: {
            enabled: true,
            model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
          },
          ollama: {
            enabled: true,
            baseUrl: "http://localhost:11434",
          },
        },
      },
    } as unknown as Parameters<typeof normalizeTranslationSettings>[0]);

    expect(settings.translationProvider.selection.activeProviderId).toBe("webllm");
    expect(settings.translationProvider.selection.selectedModel).toBe(
      "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    );
    expect(settings.translationProvider.providerConfigs.webllm?.enabled).toBe(true);
    expect(settings.translationProvider.providerConfigs.ollama?.baseUrl).toBe(
      "http://localhost:11434",
    );
  });

  it("sets activeProviderId", async () => {
    await setActiveTranslationProvider("webllm");

    expect(mocks.settingsSetValue).toHaveBeenCalledWith(
      expect.objectContaining({
        translationProvider: expect.objectContaining({
          selection: expect.objectContaining({
            activeProviderId: "webllm",
          }),
        }),
      }),
    );
  });

  it("sets activeProviderId without disabling other provider configs", async () => {
    mocks.settingsGetValue.mockResolvedValue({
      translationProvider: {
        selection: {
          activeProviderId: "ollama",
        },
        providerConfigs: {
          ollama: {
            enabled: true,
            baseUrl: "http://localhost:11434",
          },
          webllm: {
            enabled: true,
            model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
          },
          deepl: {
            enabled: false,
            apiKeyRef: "deepl-key",
          },
        },
      },
    });

    await setActiveTranslationProvider("deepl");

    const [storedSettings] = mocks.settingsSetValue.mock.lastCall ?? [];
    expect(storedSettings).toEqual(
      expect.objectContaining({
        translationProvider: expect.objectContaining({
          selection: expect.objectContaining({
            activeProviderId: "deepl",
          }),
          providerConfigs: expect.objectContaining({
            ollama: expect.objectContaining({
              enabled: true,
            }),
            webllm: expect.objectContaining({
              enabled: true,
            }),
            deepl: expect.objectContaining({
              enabled: false,
              apiKeyRef: "deepl-key",
            }),
          }),
        }),
      }),
    );
  });

  it("sets selectedModel", async () => {
    await setActiveTranslationProviderModel("llama3.2:latest");

    expect(mocks.settingsSetValue).toHaveBeenCalledWith(
      expect.objectContaining({
        translationProvider: expect.objectContaining({
          selection: expect.objectContaining({
            selectedModel: "llama3.2:latest",
          }),
        }),
      }),
    );
  });

  it("sets provider config", async () => {
    await setTranslationProviderConfig("gateway", {
      enabled: true,
      baseUrl: "https://gateway.example.com/v1",
      model: "gpt-4.1-mini",
    });

    expect(mocks.settingsSetValue).toHaveBeenCalledWith(
      expect.objectContaining({
        translationProvider: expect.objectContaining({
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
        translationProvider: expect.objectContaining({
          selection: expect.objectContaining({
            activeProviderId: "wasm-nmt",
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

  it("writes only translationProvider and removes old fallbackTranslation settings", async () => {
    mocks.settingsGetValue.mockResolvedValue({
      fallbackTranslation: {
        selection: {
          selectedProviderId: "webllm",
        },
        providerConfigs: {
          webllm: {
            enabled: true,
          },
        },
      },
      preferredOllamaModel: "legacy-model",
      webllmEnabled: true,
    });

    await setActiveTranslationProvider("ollama");

    expect(mocks.settingsSetValue).toHaveBeenCalledWith(
      expect.objectContaining({
        translationProvider: expect.objectContaining({
          selection: expect.objectContaining({
            activeProviderId: "ollama",
          }),
        }),
      }),
    );
    const [storedSettings] = mocks.settingsSetValue.mock.lastCall ?? [];
    expect(storedSettings).not.toHaveProperty("fallbackTranslation");
    expect(storedSettings).not.toHaveProperty("preferredOllamaModel");
    expect(storedSettings).not.toHaveProperty("webllmEnabled");
  });
});
