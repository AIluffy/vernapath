import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  storageLocalGet: vi.fn(),
  storageLocalSet: vi.fn(),
}));

vi.mock("~/lib/platform/storage/local", () => ({
  storageLocalGet: mocks.storageLocalGet,
  storageLocalSet: mocks.storageLocalSet,
}));

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "zh-CN",
  },
}));

vi.mock("~/lib/platform/storage/keys", () => ({
  STORAGE_KEYS: {
    settings: "settings",
  },
}));

import { getSettings, updateSettings } from "../store";

describe("settings store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    mocks.storageLocalGet.mockResolvedValue({});
    mocks.storageLocalSet.mockResolvedValue(undefined);
  });

  it("falls back to the app target language with native-first disabled", async () => {
    vi.stubGlobal("navigator", {
      languages: ["it-IT"],
      language: "it-IT",
    });

    const settings = await getSettings();

    expect(settings.defaultTargetLanguage).toBe("zh-CN");
    expect(settings.nativeFirst).toBe(false);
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
    mocks.storageLocalGet.mockResolvedValue({
      settings: {
        defaultTargetLanguage: "ja",
      },
    });

    const settings = await getSettings();

    expect(settings.defaultTargetLanguage).toBe("ja");
  });

  it("updates only settings-owned fields", async () => {
    mocks.storageLocalGet.mockResolvedValue({
      settings: {
        defaultTargetLanguage: "ja",
        fallbackTranslation: {
          mode: "auto-fallback",
        },
      },
    });

    await updateSettings({
      nativeFirst: true,
    });

    expect(mocks.storageLocalSet).toHaveBeenCalledWith({
      settings: expect.objectContaining({
        defaultTargetLanguage: "ja",
        nativeFirst: true,
        fallbackTranslation: {
          mode: "auto-fallback",
        },
      }),
    });
  });
});
