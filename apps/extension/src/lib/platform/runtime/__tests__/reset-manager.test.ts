import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  clearCapabilityCache: vi.fn(),
  clearRecipeCache: vi.fn(),
  clearTranslationCache: vi.fn(),
  clearRecentLogEvents: vi.fn(),
  resetMetrics: vi.fn(),
  resetRuntimeModeState: vi.fn(),
  clearStoredProviderStates: vi.fn(),
  clearStoredTabSessionStates: vi.fn(),
  clearWasmRuntimeCaches: vi.fn(),
  unloadWebLlmRuntime: vi.fn(),
  storageLocalGet: vi.fn(),
  storageLocalSet: vi.fn(),
}));

vi.mock("~/lib/domains/language/capability-cache", () => ({
  clearCapabilityCache: mocks.clearCapabilityCache,
}));

vi.mock("~/lib/domains/language/recipe-cache", () => ({
  clearRecipeCache: mocks.clearRecipeCache,
}));

vi.mock("~/lib/domains/translation/cache", () => ({
  clearTranslationCache: mocks.clearTranslationCache,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  clearRecentLogEvents: mocks.clearRecentLogEvents,
  createLogger: () => ({
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  }),
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  resetMetrics: mocks.resetMetrics,
}));

vi.mock("~/lib/platform/runtime/mode-manager", () => ({
  resetRuntimeModeState: mocks.resetRuntimeModeState,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  clearStoredProviderStates: mocks.clearStoredProviderStates,
  clearStoredTabSessionStates: mocks.clearStoredTabSessionStates,
}));

vi.mock("~/lib/domains/translation/providers/wasm-nmt-runtime", () => ({
  clearRuntimeCaches: mocks.clearWasmRuntimeCaches,
}));

vi.mock("~/lib/domains/ai/runtime/webllm-runtime", () => ({
  unloadWebLlmRuntime: mocks.unloadWebLlmRuntime,
}));

vi.mock("~/lib/platform/storage/local", () => ({
  storageLocalGet: mocks.storageLocalGet,
  storageLocalSet: mocks.storageLocalSet,
}));

vi.mock("~/lib/platform/storage/keys", () => ({
  STORAGE_KEYS: {
    settings: "settings",
  },
}));

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "zh-CN",
  },
}));

import { DEFAULT_AI_SETTINGS } from "~/lib/domains/ai/settings-store";
import { normalizeTranslationSettings } from "~/lib/domains/translation/settings-store";
import { DEFAULT_SETTINGS } from "~/lib/domains/settings/store";
import { resetAllSettings } from "../reset-manager";

describe("reset manager", () => {
  let storedSettings: Record<string, unknown>;

  beforeEach(() => {
    vi.clearAllMocks();
    storedSettings = {
      defaultTargetLanguage: "ja",
      nativeFirst: true,
      fallbackTranslation: {
        mode: "auto-fallback",
        selection: {
          selectedProviderId: "webllm",
        },
        providerConfigs: {
          ollama: {
            enabled: false,
            transport: "http-api",
            model: "custom-ollama",
          },
          webllm: {
            enabled: true,
            transport: "browser-direct",
            model: "custom-webllm",
          },
        },
      },
      ollamaBaseUrl: "http://127.0.0.1:11435",
      preferredOllamaModel: "custom-ollama",
      preferredWebllmModel: "custom-webllm",
      ai: {
        ...DEFAULT_AI_SETTINGS,
        retryCount: 9,
        enabledProviders: ["gateway"],
      },
    };
    mocks.storageLocalGet.mockImplementation(async () => ({ settings: storedSettings }));
    mocks.storageLocalSet.mockImplementation(
      async ({ settings }: { settings: Record<string, unknown> }) => {
        storedSettings = settings;
      },
    );
  });

  it("resets base, translation, and ai settings stores", async () => {
    const expectedTranslationSettings = normalizeTranslationSettings(undefined);

    await resetAllSettings();

    expect(storedSettings).toEqual(
      expect.objectContaining({
        ...DEFAULT_SETTINGS,
        ...expectedTranslationSettings,
        ai: DEFAULT_AI_SETTINGS,
      }),
    );
    expect(storedSettings.fallbackTranslation).toEqual(
      expectedTranslationSettings.fallbackTranslation,
    );
    expect(storedSettings.ai).toEqual(DEFAULT_AI_SETTINGS);
    expect(mocks.storageLocalSet).toHaveBeenCalledTimes(1);
  });
});
