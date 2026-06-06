import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  clearRuntimeModeOverride: vi.fn(),
  getRuntimeSummary: vi.fn(),
  getProviderRuntimeStatus: vi.fn(),
  initializeProviderRuntime: vi.fn(),
  pickSummary: vi.fn(),
  getTranslationSettings: vi.fn(),
  resetRuntimeModeState: vi.fn(),
  setDefaultTargetLanguage: vi.fn(),
  setLightweightMode: vi.fn(),
  setNativeFirst: vi.fn(),
  setPerformanceTracingEnabled: vi.fn(),
  setProviderBaseUrl: vi.fn(),
  setProviderEnabled: vi.fn(),
  setProviderModel: vi.fn(),
  setTranslationProviderConfigField: vi.fn(),
  setRecipeCacheEnabled: vi.fn(),
  setRecipeCacheTtlHours: vi.fn(),
  setRuntimeMode: vi.fn(),
  setActiveTranslationProvider: vi.fn(),
  setStartupMode: vi.fn(),
  getProviderSettingsEntry: vi.fn(),
}));

vi.mock("~/lib/platform/messaging/provider-runtime-client", () => ({
  getProviderRuntimeStatus: mocks.getProviderRuntimeStatus,
  initializeProviderRuntime: mocks.initializeProviderRuntime,
  runProviderRuntimeTask: vi.fn(),
  warmupProviderRuntime: vi.fn(),
}));

vi.mock("~/lib/platform/browser/language-switcher-tab", () => ({
  focusActiveTabForLanguageSwitcher: vi.fn(),
}));

vi.mock("~/lib/platform/runtime/mode-manager", () => ({
  clearRuntimeModeOverride: mocks.clearRuntimeModeOverride,
  resetRuntimeModeState: mocks.resetRuntimeModeState,
  setRuntimeMode: mocks.setRuntimeMode,
}));

vi.mock("~/lib/platform/runtime/reset-manager", () => ({
  resetAllSettings: vi.fn(),
  resetCaches: vi.fn(),
  resetCapabilityCache: vi.fn(),
  resetProviderStates: vi.fn(),
  resetRecipeCacheOnly: vi.fn(),
  resetTranslationCacheOnly: vi.fn(),
}));

vi.mock("~/lib/domains/settings/store", () => ({
  setAllowRecipeAutoPromote: vi.fn(),
  setCacheEnabled: vi.fn(),
  setDebug: vi.fn(),
  setDefaultTargetLanguage: mocks.setDefaultTargetLanguage,
  setDiagnosticsEnabled: vi.fn(),
  setLlmRecipeAssistEnabled: vi.fn(),
  setMaxCacheEntries: vi.fn(),
  setMaxRecentLogs: vi.fn(),
  setMinConfidenceForSkippingLlm: vi.fn(),
  setNativeFirst: mocks.setNativeFirst,
  setPerformanceTracingEnabled: mocks.setPerformanceTracingEnabled,
  setRecipeCacheEnabled: mocks.setRecipeCacheEnabled,
  setRecipeCacheTtlHours: mocks.setRecipeCacheTtlHours,
  setStartupMode: mocks.setStartupMode,
  setTranslationCacheEnabled: vi.fn(),
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
  getTranslationSettings: mocks.getTranslationSettings,
  setTranslationProviderConfigField: mocks.setTranslationProviderConfigField,
  setProviderBaseUrl: mocks.setProviderBaseUrl,
  setProviderEnabled: mocks.setProviderEnabled,
  setProviderModel: mocks.setProviderModel,
  setActiveTranslationProvider: mocks.setActiveTranslationProvider,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  setLightweightMode: mocks.setLightweightMode,
}));

vi.mock("~/lib/support/observability/runtime-summary", () => ({
  getRuntimeSummary: mocks.getRuntimeSummary,
  pickSummary: mocks.pickSummary,
}));

vi.mock("~/lib/support/observability/webllm-actions", () => ({
  retryWebLlmOffscreenRuntime: vi.fn(),
}));

vi.mock("~/lib/domains/ai/runtime/webllm-runtime", () => ({
  ensureWebLlmInitialized: vi.fn(),
  unloadWebLlmRuntime: vi.fn(),
}));

import { connectWasmNmt, connectWebLlm } from "../runtime-actions";

describe("runtime connect actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getRuntimeSummary.mockResolvedValue({
      currentLanguagePair: {
        source: "en",
        target: "zh-CN",
      },
    });
    mocks.pickSummary.mockResolvedValue({
      currentLanguagePair: {
        source: "en",
        target: "zh-CN",
      },
    });
    mocks.getTranslationSettings.mockResolvedValue({
      translationProvider: {
        providerConfigs: {
          webllm: {
            enabled: false,
            loadPolicy: "manual",
            model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
          },
        },
        selection: {
          activeProviderId: "webllm",
        },
      },
    });
    mocks.getProviderSettingsEntry.mockImplementation(
      (settings, providerId) => settings.translationProvider.providerConfigs[providerId] ?? {},
    );
    mocks.getProviderRuntimeStatus.mockResolvedValue({
      task: "execution.provider-task",
      providerId: "webllm",
      status: {
        id: "webllm",
        state: "download-required",
      },
    });
  });

  it("connects WebLLM by selecting it and probing status without initializing the model", async () => {
    await connectWebLlm();

    expect(mocks.setActiveTranslationProvider).toHaveBeenCalledWith("webllm");
    expect(mocks.getProviderRuntimeStatus).toHaveBeenCalledWith("webllm", {
      enabled: true,
    });
    expect(mocks.initializeProviderRuntime).not.toHaveBeenCalled();
  });

  it("connects WASM NMT by selecting it and loading status without downloading a pair", async () => {
    await connectWasmNmt();

    expect(mocks.pickSummary).toHaveBeenCalledWith("currentLanguagePair");
    expect(mocks.getRuntimeSummary).toHaveBeenCalledOnce();
    expect(mocks.setActiveTranslationProvider).toHaveBeenCalledWith("wasm-nmt");
    expect(mocks.getProviderRuntimeStatus).toHaveBeenCalledWith("wasm-nmt", {
      enabled: true,
      sourceLanguage: "en",
      targetLanguage: "zh-CN",
    });
    expect(mocks.initializeProviderRuntime).not.toHaveBeenCalled();
  });
});
