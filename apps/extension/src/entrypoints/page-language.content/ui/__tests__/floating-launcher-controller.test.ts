import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";

const mocks = vi.hoisted(() => ({
  getAppSettingsSnapshot: vi.fn(),
  getStoredWasmNmtRuntimeState: vi.fn(),
  getStoredWebLlmCachedModels: vi.fn(),
  getStoredWebLlmRuntimeState: vi.fn(),
  requestOffscreenTask: vi.fn(),
  requestProviderModels: vi.fn(),
  subscribeLanguageStatus: vi.fn(() => vi.fn()),
  setDefaultTargetLanguage: vi.fn(),
  setExclusiveFallbackProvider: vi.fn(),
  setFallbackProviderConfigField: vi.fn(),
  setNativeFirst: vi.fn(),
  addStorageListener: vi.fn(),
  removeStorageListener: vi.fn(),
}));

vi.mock("~/lib/support/app-settings-snapshot", () => ({
  getAppSettingsSnapshot: mocks.getAppSettingsSnapshot,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredWasmNmtRuntimeState: mocks.getStoredWasmNmtRuntimeState,
  getStoredWebLlmCachedModels: mocks.getStoredWebLlmCachedModels,
  getStoredWebLlmRuntimeState: mocks.getStoredWebLlmRuntimeState,
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  requestLanguageSwitch: vi.fn(),
  requestOffscreenTask: mocks.requestOffscreenTask,
  requestOpenDashboard: vi.fn(),
  requestProviderModels: mocks.requestProviderModels,
}));

vi.mock("~/lib/platform/messaging/content-handlers", () => ({
  subscribeLanguageStatus: mocks.subscribeLanguageStatus,
}));

vi.mock("~/lib/domains/settings/store", () => ({
  setDefaultTargetLanguage: mocks.setDefaultTargetLanguage,
  setNativeFirst: mocks.setNativeFirst,
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  setExclusiveFallbackProvider: mocks.setExclusiveFallbackProvider,
  setFallbackProviderConfigField: mocks.setFallbackProviderConfigField,
}));

function createSettingsSnapshot(): AppSettingsSnapshot {
  return {
    defaultTargetLanguage: "zh-CN",
    fallbackTranslation: {
      selection: {
        selectedProviderId: "wasm-nmt",
      },
      providerConfigs: {
        "wasm-nmt": {
          enabled: true,
          transport: "local-runtime",
          loadPolicy: "on-select",
          registryUrl: "https://example.com/index.json",
        },
      },
    },
    nativeFirst: true,
  } as unknown as AppSettingsSnapshot;
}

function createCapability(): SiteLanguageCapability {
  return {
    pageLang: "en",
    supportedLanguages: [],
    confidence: 0.42,
    switchMode: "unknown",
  };
}

describe("floating launcher controller", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getAppSettingsSnapshot.mockResolvedValue(createSettingsSnapshot());
    mocks.getStoredWasmNmtRuntimeState.mockResolvedValue({
      state: "download-required",
      supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
      cachedLanguagePairs: [],
      loadedLanguagePairs: [],
      registryUrl: "https://example.com/index.json",
      updatedAt: "2026-06-02T00:00:00.000Z",
    });
    mocks.getStoredWebLlmCachedModels.mockResolvedValue([]);
    mocks.getStoredWebLlmRuntimeState.mockResolvedValue(null);
    mocks.requestOffscreenTask.mockResolvedValue({
      task: "execution.provider-task",
      providerId: "wasm-nmt",
      status: {
        id: "wasm-nmt",
        state: "downloading",
        available: false,
      },
    });
    vi.stubGlobal("browser", {
      storage: {
        onChanged: {
          addListener: mocks.addStorageListener,
          removeListener: mocks.removeStorageListener,
        },
      },
    });
    vi.stubGlobal("$state", <T>(value: T) => value);
    vi.stubGlobal(
      "$derived",
      Object.assign(<T>(value: T) => value, {
        by: <T>(fn: () => T) => fn(),
      }),
    );
    vi.stubGlobal("document", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      innerHeight: 720,
      innerWidth: 1280,
      removeEventListener: vi.fn(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("auto-loads the selected WASM NMT language pair after initial settings sync", async () => {
    const { createFloatingLauncherController } =
      await import("../floating-launcher-controller.svelte");
    const controller = createFloatingLauncherController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    const cleanup = controller.mount();
    await vi.waitFor(() => {
      expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
        task: "execution.provider-task",
        providerId: "wasm-nmt",
        providerTask: "provider.initialize",
        providerContext: {
          sourceLanguage: "en",
          targetLanguage: "zh-CN",
        },
      });
    });

    cleanup();
  });
});

describe("production language controller", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getAppSettingsSnapshot.mockResolvedValue(createSettingsSnapshot());
    mocks.getStoredWasmNmtRuntimeState.mockResolvedValue({
      state: "download-required",
      supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
      cachedLanguagePairs: [],
      loadedLanguagePairs: [],
      registryUrl: "https://example.com/index.json",
      updatedAt: "2026-06-02T00:00:00.000Z",
    });
    mocks.getStoredWebLlmCachedModels.mockResolvedValue([]);
    mocks.getStoredWebLlmRuntimeState.mockResolvedValue(null);
    mocks.requestOffscreenTask.mockResolvedValue({
      task: "execution.provider-task",
      providerId: "wasm-nmt",
      status: {
        id: "wasm-nmt",
        state: "downloading",
        available: false,
      },
    });
    vi.stubGlobal("browser", {
      storage: {
        onChanged: {
          addListener: mocks.addStorageListener,
          removeListener: mocks.removeStorageListener,
        },
      },
    });
    vi.stubGlobal("$state", <T>(value: T) => value);
    vi.stubGlobal(
      "$derived",
      Object.assign(<T>(value: T) => value, {
        by: <T>(fn: () => T) => fn(),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("auto-loads the selected WASM NMT language pair after production settings sync", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    const cleanup = controller.mount();
    await vi.waitFor(() => {
      expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
        task: "execution.provider-task",
        providerId: "wasm-nmt",
        providerTask: "provider.initialize",
        providerContext: {
          sourceLanguage: "en",
          targetLanguage: "zh-CN",
        },
      });
    });

    cleanup();
  });
});
