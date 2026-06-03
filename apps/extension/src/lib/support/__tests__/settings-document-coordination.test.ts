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

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "zh-CN",
  },
}));

import { DEFAULT_AI_SETTINGS, setAiRetryCount } from "~/lib/domains/ai/settings-store";
import {
  normalizeTranslationSettings,
  setProviderBaseUrl,
} from "~/lib/domains/translation/settings-store";

describe("settings document coordination", () => {
  let storedSettings: Record<string, unknown>;

  beforeEach(() => {
    vi.clearAllMocks();
    storedSettings = {
      ai: DEFAULT_AI_SETTINGS,
      ...normalizeTranslationSettings(undefined),
    };
    mocks.settingsGetValue.mockImplementation(async () => storedSettings);
    mocks.settingsSetValue.mockImplementation(async (settings: Record<string, unknown>) => {
      storedSettings = settings;
    });
  });

  it("preserves updates from independent settings slices that share one storage document", async () => {
    await Promise.all([setProviderBaseUrl("ollama", "http://127.0.0.1:11435"), setAiRetryCount(5)]);

    expect((storedSettings.ai as typeof DEFAULT_AI_SETTINGS).retryCount).toBe(5);
    expect(storedSettings.ollamaBaseUrl).toBe("http://127.0.0.1:11435");
    expect(
      normalizeTranslationSettings(storedSettings).fallbackTranslation.providerConfigs.ollama
        ?.baseUrl,
    ).toBe("http://127.0.0.1:11435");
  });
});
