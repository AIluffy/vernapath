import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  settingsGetValue: vi.fn(),
  settingsSetValue: vi.fn(),
}));

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "zh-CN",
  },
}));

vi.mock("~/lib/platform/storage/items", () => ({
  STORAGE_ITEMS: {
    settings: {
      getValue: mocks.settingsGetValue,
      setValue: mocks.settingsSetValue,
    },
  },
}));

import { getSettings, updateSettings } from "../store";

describe("settings store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    mocks.settingsGetValue.mockResolvedValue(null);
    mocks.settingsSetValue.mockResolvedValue(undefined);
  });

  it("falls back to the app target language with native-first enabled", async () => {
    vi.stubGlobal("navigator", {
      languages: ["it-IT"],
      language: "it-IT",
    });

    const settings = await getSettings();

    expect(settings.defaultTargetLanguage).toBe("zh-CN");
    expect(settings.nativeFirst).toBe(true);
  });

  it("uses the browser language as the new-install target when it matches common options", async () => {
    vi.stubGlobal("navigator", {
      languages: ["fr-CA", "en-US"],
      language: "fr-CA",
    });

    const settings = await getSettings();

    expect(settings.defaultTargetLanguage).toBe("fr");
  });

  it("keeps a stored target language before browser preferences", async () => {
    vi.stubGlobal("navigator", {
      languages: ["fr-CA", "en-US"],
      language: "fr-CA",
    });
    mocks.settingsGetValue.mockResolvedValue({
      defaultTargetLanguage: "ja",
    });

    const settings = await getSettings();

    expect(settings.defaultTargetLanguage).toBe("ja");
  });

  it("updates settings-owned fields and removes translation-owned legacy fields", async () => {
    mocks.settingsGetValue.mockResolvedValue({
      defaultTargetLanguage: "ja",
      defaultMode: "balanced",
      fallbackTranslation: {
        selection: {
          selectedProviderId: "ollama",
        },
      },
      translationProvider: {
        mode: "auto-fallback",
        selection: {
          activeProviderId: "webllm",
        },
      },
      preferredOllamaModel: "legacy-model",
      webllmEnabled: true,
    });

    await updateSettings({
      nativeFirst: true,
    });

    const storedSettings = mocks.settingsSetValue.mock.calls[0]?.[0];
    expect(storedSettings).toEqual(
      expect.objectContaining({
        defaultTargetLanguage: "ja",
        nativeFirst: true,
        translationProvider: {
          selection: expect.objectContaining({
            activeProviderId: "webllm",
          }),
          providerConfigs: expect.any(Object),
        },
      }),
    );
    expect(storedSettings).toHaveProperty("defaultMode", "balanced");
    expect(storedSettings).not.toHaveProperty("fallbackTranslation");
    expect(storedSettings).not.toHaveProperty("preferredOllamaModel");
    expect(storedSettings).not.toHaveProperty("webllmEnabled");
    expect(storedSettings.translationProvider).not.toHaveProperty("mode");
  });
});
