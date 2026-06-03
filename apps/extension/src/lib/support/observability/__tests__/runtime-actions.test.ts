import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  clearRuntimeModeOverride: vi.fn(),
  getActiveTab: vi.fn(),
  getRuntimeSummary: vi.fn(),
  pickSummary: vi.fn(),
  getTranslationSettings: vi.fn(),
  requestOffscreenTask: vi.fn(),
  resetRuntimeModeState: vi.fn(),
  setDefaultTargetLanguage: vi.fn(),
  setLightweightMode: vi.fn(),
  setNativeFirst: vi.fn(),
  setOllamaBaseUrl: vi.fn(),
  setPerformanceTracingEnabled: vi.fn(),
  setPreferredWebllmModel: vi.fn(),
  setRecipeCacheEnabled: vi.fn(),
  setRecipeCacheTtlHours: vi.fn(),
  setRuntimeMode: vi.fn(),
  setSelectedFallbackProvider: vi.fn(),
  setStartupMode: vi.fn(),
  setWasmNmtAutoInitialize: vi.fn(),
  setWasmNmtEnabled: vi.fn(),
  setWebllmAutoWarmup: vi.fn(),
  setWebllmEnabled: vi.fn(),
}));

vi.mock("~/lib/platform/browser/tabs", () => ({
  getActiveTab: mocks.getActiveTab,
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  requestOffscreenTask: mocks.requestOffscreenTask,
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
  getTranslationSettings: mocks.getTranslationSettings,
  setOllamaBaseUrl: mocks.setOllamaBaseUrl,
  setPreferredWebllmModel: mocks.setPreferredWebllmModel,
  setSelectedFallbackProvider: mocks.setSelectedFallbackProvider,
  setWasmNmtAutoInitialize: mocks.setWasmNmtAutoInitialize,
  setWasmNmtEnabled: mocks.setWasmNmtEnabled,
  setWebllmAutoWarmup: mocks.setWebllmAutoWarmup,
  setWebllmEnabled: mocks.setWebllmEnabled,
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
      preferredWebllmModel: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
      webllmEnabled: false,
      webllmAutoWarmup: false,
    });
    mocks.requestOffscreenTask.mockResolvedValue({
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

    expect(mocks.setSelectedFallbackProvider).toHaveBeenCalledWith("webllm");
    expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
      task: "execution.provider-task",
      providerId: "webllm",
      providerTask: "provider.get-status",
      providerContext: {
        enabled: true,
      },
    });
    expect(
      mocks.requestOffscreenTask.mock.calls.some(
        ([payload]) => payload.providerTask === "provider.initialize",
      ),
    ).toBe(false);
  });

  it("connects WASM NMT by selecting it and loading status without downloading a pair", async () => {
    await connectWasmNmt();

    expect(mocks.pickSummary).toHaveBeenCalledWith("currentLanguagePair");
    expect(mocks.getRuntimeSummary).toHaveBeenCalledOnce();
    expect(mocks.setSelectedFallbackProvider).toHaveBeenCalledWith("wasm-nmt");
    expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
      task: "execution.provider-task",
      providerId: "wasm-nmt",
      providerTask: "provider.get-status",
      providerContext: {
        enabled: true,
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
    });
    expect(
      mocks.requestOffscreenTask.mock.calls.some(
        ([payload]) => payload.providerTask === "provider.initialize",
      ),
    ).toBe(false);
  });
});
