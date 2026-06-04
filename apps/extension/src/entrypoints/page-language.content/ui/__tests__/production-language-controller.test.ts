import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";

const mocks = vi.hoisted(() => ({
  getAppSettingsSnapshot: vi.fn(),
  getStoredWasmNmtRuntimeState: vi.fn(),
  requestOffscreenTask: vi.fn(),
  subscribeLanguageStatus: vi.fn(() => vi.fn()),
  watchSettings: vi.fn(() => vi.fn()),
}));

vi.mock("~/lib/support/app-settings-snapshot", () => ({
  getAppSettingsSnapshot: mocks.getAppSettingsSnapshot,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredWasmNmtRuntimeState: mocks.getStoredWasmNmtRuntimeState,
}));

vi.mock("~/lib/platform/storage/items", () => ({
  STORAGE_ITEMS: {
    settings: {
      watch: mocks.watchSettings,
    },
  },
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  requestLanguageSwitch: vi.fn(),
  requestOffscreenTask: mocks.requestOffscreenTask,
  requestOpenDashboard: vi.fn(),
}));

vi.mock("~/lib/platform/messaging/content-handlers", () => ({
  subscribeLanguageStatus: mocks.subscribeLanguageStatus,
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
      runtime: {},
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
