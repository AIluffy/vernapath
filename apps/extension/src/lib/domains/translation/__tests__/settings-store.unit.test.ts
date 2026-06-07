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

  it("includes translation provider defaults", async () => {
    const settings = await getTranslationSettings();

    expect(settings.translationProvider).toEqual(DEFAULT_TRANSLATION_SETTINGS.translationProvider);
    expect(settings.translationProvider.selection.activeProviderId).toBe("wasm-nmt");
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

  it("writes provider config under translationProvider", async () => {
    await setProviderBaseUrl("ollama", "http://127.0.0.1:11435");
    await setProviderModel("webllm", "Qwen2.5-1.5B-Instruct-q4f16_1-MLC");
    await setProviderEnabled("wasm-nmt", false);

    for (const [storedSettings] of mocks.settingsSetValue.mock.calls) {
      expect(storedSettings).toHaveProperty("translationProvider");
    }
  });
});
