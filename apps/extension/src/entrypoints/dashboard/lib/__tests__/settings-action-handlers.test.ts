import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("../app-settings-actions", () => ({}));

import {
  createSettingsActionHandlers,
  type RunSettingsAction,
  type SettingsActionDependencies,
} from "../settings-action-handlers";
import type { AppSettingsSummary } from "../app-settings-summary";

describe("createSettingsActionHandlers", () => {
  it("keeps the public settings action group shape stable", () => {
    const handlers = createSettingsActionHandlers(() => undefined);

    expect(Object.keys(handlers)).toEqual([
      "basic",
      "general",
      "providers",
      "providerWorkspace",
      "webllm",
      "language",
      "fallback",
      "cache",
      "diagnostics",
    ]);
    expect(Object.keys(handlers.basic)).toEqual([
      "onDefaultLanguageChange",
      "onSourceLanguageChange",
      "onShowPageLanguageButtonChange",
      "onDefaultPageBehaviorChange",
      "onUseSiteLanguageWhenAvailableChange",
      "onTranslationEngineChange",
      "onAskBeforeRemoteProvidersChange",
    ]);
    expect(Object.keys(handlers.general)).toEqual([
      "onDefaultLanguageChange",
      "onThemeChange",
      "onStartupModeChange",
      "onNativeFirstChange",
      "onAutoSwitchChange",
    ]);
    expect(Object.keys(handlers.providers)).toEqual([
      "onNativeFirstToggle",
      "onTestOllamaConnection",
      "onRefreshOllamaModels",
      "onInitializeWebLlm",
      "onRetryWebLlm",
      "onCancelWebLlm",
      "onInitializeWasm",
      "onRetryWasm",
      "onClearWasmCaches",
      "onRefreshAiCatalog",
      "onAiSmallModelChange",
      "onAiEnabledProvidersChange",
      "onAiDisabledProvidersChange",
      "onAiRetryCountChange",
      "onAiTimeoutChange",
      "onAiCatalogMaxAgeChange",
      "onAiProviderEnabledChange",
      "onAiCustomProviderChange",
      "onAiProviderBaseUrlChange",
      "onAiProviderDefaultModelChange",
      "onAiProviderApiKeyChange",
      "onRefreshAiProviderHealth",
      "onClearAiProviderApiKey",
      "onRemoveAiCustomProvider",
      "onOllamaAutoDetectChange",
    ]);
    expect(Object.keys(handlers.providerWorkspace)).toEqual([
      "onSelectedProviderChange",
      "onProviderConfigFieldChange",
      "onConnectFallbackApiKey",
      "onDisconnectFallbackApiKey",
      "onConnectAiProviderApiKey",
      "onDisconnectAiProvider",
      "onConnectOpenAiOAuth",
      "onStartOpenAiOAuthDeviceCode",
      "onConnectOpenAiOAuthDeviceCode",
      "onConnectLocalServerProvider",
      "onConnectWebLlmRuntime",
      "onConnectWasmNmtRuntime",
      "onInitializeWebLlm",
      "onRetryWebLlm",
      "onCancelWebLlm",
      "onInitializeWasm",
      "onRetryWasm",
      "onClearWasmCaches",
      "onTestOllamaConnection",
      "onRefreshOllamaModels",
      "onRefreshLocalServerModels",
      "onRefreshAiCatalog",
      "onAiSmallModelChange",
      "onAiEnabledProvidersChange",
      "onAiDisabledProvidersChange",
      "onAiRetryCountChange",
      "onAiTimeoutChange",
      "onAiCatalogMaxAgeChange",
      "onAiProviderEnabledChange",
      "onAiCustomProviderChange",
      "onAiProviderBaseUrlChange",
      "onAiProviderDefaultModelChange",
      "onRefreshAiProviderHealth",
      "onRemoveAiCustomProvider",
      "onOllamaAutoDetectChange",
    ]);
    expect(Object.keys(handlers.webllm)).toEqual([
      "onEnabledChange",
      "onAutoWarmupChange",
      "onModelChange",
      "onUseAsFallback",
      "onInitialize",
      "onWarmup",
      "onRetry",
      "onCancel",
    ]);
    expect(Object.keys(handlers.language)).toEqual([
      "onSourceLanguageChange",
      "onDefaultPageBehaviorChange",
      "onDetectionStrictnessChange",
      "onLocaleNormalizationChange",
      "onMinConfidenceChange",
      "onShowFloatingSwitcherChange",
      "onLlmAssistChange",
    ]);
    expect(Object.keys(handlers.fallback)).toEqual([
      "onNativeFirstChange",
      "onSelectedProviderChange",
      "onProviderConfigFieldChange",
      "onInitializeWebLlm",
      "onRetryWebLlm",
      "onCancelWebLlm",
      "onInitializeWasmNmt",
      "onRetryWasmNmt",
    ]);
    expect(Object.keys(handlers.cache)).toEqual([
      "onStartupModeChange",
      "onCacheEnabledChange",
      "onRecipeCacheEnabledChange",
      "onTranslationCacheEnabledChange",
      "onRecipeCacheTtlChange",
      "onMaxCacheEntriesChange",
      "onOllamaHealthCheckIntervalChange",
      "onWasmEnabledChange",
      "onWasmAutoInitializeChange",
      "onResetCapabilityCache",
      "onResetRecipeCache",
      "onResetTranslationCache",
      "onResetProviderStates",
      "onResetAllSettings",
    ]);
    expect(Object.keys(handlers.diagnostics)).toEqual([
      "onDebugChange",
      "onDiagnosticsEnabledChange",
      "onPerformanceTracingChange",
      "onMaxRecentLogsChange",
    ]);
  });

  it("binds a save action that resolves the updated summary", async () => {
    type CustomProviderConfig = Parameters<
      SettingsActionDependencies["saveAiCustomProviderValue"]
    >[0];

    const input: CustomProviderConfig = {
      providerId: "custom",
      label: "Custom",
      baseUrl: "https://api.example.test/v1",
    };
    const savedSummary = {
      settings: {
        savedCustomProvider: input,
      },
    } as unknown as AppSettingsSummary;
    const runActionPromise = Promise.resolve(true);
    let capturedAction:
      | {
          label: string;
          action: () => Promise<AppSettingsSummary>;
          successMessage?: string;
        }
      | undefined;
    const runAction: RunSettingsAction = (label, action, successMessage) => {
      capturedAction = { label, action, successMessage };
      return runActionPromise;
    };
    const handlers = createSettingsActionHandlers(runAction, {
      saveAiCustomProviderValue: async (config) =>
        ({
          settings: {
            savedCustomProvider: config,
          },
        }) as unknown as AppSettingsSummary,
    });

    const result = handlers.providers.onAiCustomProviderChange(input);

    await expect(result).resolves.toBeUndefined();
    expect(capturedAction?.label).toBe("Custom provider custom");
    expect(capturedAction?.successMessage).toBe("custom saved.");
    await expect(capturedAction?.action()).resolves.toEqual(savedSummary);
  });

  it("passes through runAction failure signals", () => {
    const runAction: RunSettingsAction = () => false;
    const handlers = createSettingsActionHandlers(runAction);

    const result = handlers.providerWorkspace.onInitializeWasm();

    expect(result).toBe(false);
  });

  it("exposes startup behavior from Cache & Runtime actions", async () => {
    const savedSummary = {
      settings: {
        startupMode: "lite",
      },
    } as unknown as AppSettingsSummary;
    let capturedAction:
      | {
          label: string;
          action: () => Promise<AppSettingsSummary>;
          successMessage?: string;
        }
      | undefined;
    const runAction: RunSettingsAction = (label, action, successMessage) => {
      capturedAction = { label, action, successMessage };
    };
    const saveAppStartBehavior = vi.fn(async () => savedSummary);
    const handlers = createSettingsActionHandlers(runAction, {
      saveAppStartBehavior,
    });

    void handlers.cache.onStartupModeChange("lite");

    expect(capturedAction?.label).toBe("Startup behavior");
    expect(capturedAction?.successMessage).toBe("Startup behavior updated.");
    await expect(capturedAction?.action()).resolves.toEqual(savedSummary);
    expect(saveAppStartBehavior).toHaveBeenCalledWith("lite");
  });

  it("exposes WebLLM load actions from provider status actions", async () => {
    const initializedSummary = {
      settings: { webllm: "initialized" },
    } as unknown as AppSettingsSummary;
    const retriedSummary = { settings: { webllm: "retried" } } as unknown as AppSettingsSummary;
    const capturedActions: Array<{
      label: string;
      action: () => Promise<AppSettingsSummary>;
      successMessage?: string;
    }> = [];
    const runAction: RunSettingsAction = (label, action, successMessage) => {
      capturedActions.push({ label, action, successMessage });
    };
    const initializeWebLlmProvider = vi.fn(async () => initializedSummary);
    const retryWebLlmProvider = vi.fn(async () => retriedSummary);
    const handlers = createSettingsActionHandlers(runAction, {
      initializeWebLlmProvider,
      retryWebLlmProvider,
    });

    void handlers.providers.onInitializeWebLlm();
    void handlers.providers.onRetryWebLlm();

    expect(capturedActions.map((action) => action.label)).toEqual([
      "WebLLM download",
      "WebLLM retry",
    ]);
    expect(capturedActions.map((action) => action.successMessage)).toEqual([
      "WebLLM model download triggered.",
      "WebLLM retry triggered.",
    ]);
    await expect(capturedActions[0]?.action()).resolves.toEqual(initializedSummary);
    await expect(capturedActions[1]?.action()).resolves.toEqual(retriedSummary);
    expect(initializeWebLlmProvider).toHaveBeenCalledOnce();
    expect(retryWebLlmProvider).toHaveBeenCalledOnce();
  });

  it("exposes provider workspace connect and disconnect actions", async () => {
    const savedSummary = {
      settings: {
        providerWorkspace: "saved",
      },
    } as unknown as AppSettingsSummary;
    const capturedActions: Array<{
      label: string;
      action: () => Promise<AppSettingsSummary>;
      successMessage?: string;
    }> = [];
    const runAction: RunSettingsAction = (label, action, successMessage) => {
      capturedActions.push({ label, action, successMessage });
    };
    const saveSelectedFallbackProviderConfigFieldValue = vi.fn(async () => savedSummary);
    const saveProviderModel = vi.fn(async () => savedSummary);
    const connectAiProviderApiKeyValue = vi.fn(async () => savedSummary);
    const connectOpenAiOAuthValue = vi.fn(async () => savedSummary);
    const connectOpenAiOAuthDeviceCodeValue = vi.fn(async () => savedSummary);
    const connectLocalServerProvider = vi.fn(async () => savedSummary);
    const refreshLocalServerModels = vi.fn(async () => savedSummary);
    const disconnectAiProviderAction = vi.fn(async () => savedSummary);
    const requestOpenAiOAuthDeviceCodeAction = vi.fn(async () => ({
      verificationUrl: "https://auth.openai.com/codex/device",
      userCode: "ABCD-1234",
      deviceAuthId: "device-123",
      intervalSeconds: 1,
      expiresAt: "2026-05-31T00:00:00.000Z",
    }));
    const cancelWebLlmProvider = vi.fn(async () => savedSummary);
    const connectWebLlmProvider = vi.fn(async () => savedSummary);
    const connectWasmNmtProvider = vi.fn(async () => savedSummary);
    const initializeWebLlmProvider = vi.fn(async () => savedSummary);
    const initializeWasmNmtProvider = vi.fn(async () => savedSummary);
    const handlers = createSettingsActionHandlers(runAction, {
      saveSelectedFallbackProviderConfigFieldValue,
      saveProviderModel,
      connectAiProviderApiKeyValue,
      connectOpenAiOAuthValue,
      connectOpenAiOAuthDeviceCodeValue,
      connectLocalServerProvider,
      refreshLocalServerModels,
      cancelWebLlmProvider,
      disconnectAiProviderAction,
      requestOpenAiOAuthDeviceCodeAction,
      connectWebLlmProvider,
      connectWasmNmtProvider,
      initializeWebLlmProvider,
      initializeWasmNmtProvider,
    });

    void handlers.providerWorkspace.onConnectFallbackApiKey("deepl", "deepl-key");
    void handlers.providerWorkspace.onConnectAiProviderApiKey("openai", "sk-openai");
    void handlers.providerWorkspace.onDisconnectAiProvider("openai");
    void handlers.providerWorkspace.onConnectOpenAiOAuth();
    const deviceCode = await handlers.providerWorkspace.onStartOpenAiOAuthDeviceCode();
    void handlers.providerWorkspace.onConnectOpenAiOAuthDeviceCode(deviceCode);
    void handlers.providerWorkspace.onConnectLocalServerProvider("lmstudio");
    void handlers.providerWorkspace.onRefreshLocalServerModels("lmstudio");
    void handlers.providerWorkspace.onConnectWebLlmRuntime();
    void handlers.providerWorkspace.onCancelWebLlm();
    void handlers.providerWorkspace.onConnectWasmNmtRuntime();
    void handlers.providerWorkspace.onProviderConfigFieldChange(
      "lmstudio",
      "model",
      "qwen2.5",
      false,
    );
    void handlers.providerWorkspace.onProviderConfigFieldChange(
      "ollama",
      "model",
      "llama3.2",
      true,
    );
    void handlers.providerWorkspace.onProviderConfigFieldChange(
      "webllm",
      "prompt",
      "Translate directly.",
      true,
    );

    expect(capturedActions.map((action) => action.label)).toEqual([
      "deepl API key",
      "openai API key",
      "openai disconnect",
      "openai OAuth",
      "openai OAuth device code",
      "lmstudio local server",
      "lmstudio models",
      "WebLLM connect",
      "WebLLM cancel",
      "WASM NMT connect",
      "lmstudio model",
      "ollama model",
      "webllm prompt",
    ]);
    expect(capturedActions[1]?.successMessage).toBe("openai connected.");
    expect(capturedActions[3]?.successMessage).toBe("openai connected.");
    for (const action of capturedActions) {
      await expect(action.action()).resolves.toEqual(savedSummary);
    }
    expect(saveSelectedFallbackProviderConfigFieldValue).toHaveBeenCalledWith(
      "deepl",
      "apiKeyRef",
      "deepl-key",
    );
    expect(connectAiProviderApiKeyValue).toHaveBeenCalledWith("openai", "sk-openai");
    expect(disconnectAiProviderAction).toHaveBeenCalledWith("openai");
    expect(connectOpenAiOAuthValue).toHaveBeenCalledOnce();
    expect(requestOpenAiOAuthDeviceCodeAction).toHaveBeenCalledOnce();
    expect(connectOpenAiOAuthDeviceCodeValue).toHaveBeenCalledWith(deviceCode);
    expect(connectLocalServerProvider).toHaveBeenCalledWith("lmstudio");
    expect(refreshLocalServerModels).toHaveBeenCalledWith("lmstudio");
    expect(connectWebLlmProvider).toHaveBeenCalledOnce();
    expect(cancelWebLlmProvider).toHaveBeenCalledOnce();
    expect(connectWasmNmtProvider).toHaveBeenCalledOnce();
    expect(initializeWebLlmProvider).not.toHaveBeenCalled();
    expect(initializeWasmNmtProvider).not.toHaveBeenCalled();
    expect(saveProviderModel).toHaveBeenCalledWith("lmstudio", "qwen2.5");
    expect(saveSelectedFallbackProviderConfigFieldValue).toHaveBeenCalledWith(
      "ollama",
      "model",
      "llama3.2",
    );
    expect(saveSelectedFallbackProviderConfigFieldValue).toHaveBeenCalledWith(
      "webllm",
      "prompt",
      "Translate directly.",
    );
  });
});
