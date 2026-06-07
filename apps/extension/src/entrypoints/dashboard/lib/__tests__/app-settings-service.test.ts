import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  updateSettings: vi.fn(),
  getAiSettings: vi.fn(),
  getAiCredentialStore: vi.fn(async () => ({ providers: {} })),
  getSettings: vi.fn(),
  getTranslationSettings: vi.fn(),
  getProviderSettingsEntry: vi.fn(),
  setTranslationProviderConfigField: vi.fn(),
  setActiveTranslationProvider: vi.fn(),
  setProviderBaseUrl: vi.fn(),
  setProviderContextWindow: vi.fn(),
  setProviderEnabled: vi.fn(),
  setProviderModel: vi.fn(),
  setProviderTransport: vi.fn(),
  getRuntimeSummary: vi.fn(),
  inferTranslationProviderDefinition: vi.fn(),
  getRegisteredTranslationProviders: vi.fn(),
  getTranslationProviderConfig: vi.fn(),
  inspectOllamaEndpoint: vi.fn(async () => ({
    available: false,
    detectedModel: undefined,
    downloadedModels: [],
    message: "Not checked",
    models: [],
    runningModels: [],
  })),
  readJsonWithTimeout: vi.fn(),
  clearAiProviderCredentials: vi.fn(),
  completeOpenAiDeviceAuthorization: vi.fn(),
  connectOpenAiOAuthWithPopup: vi.fn(),
  getAiProviderCredentials: vi.fn(),
  refreshAiGatewayProviderHealth: vi.fn(),
  requestOpenAiDeviceAuthorization: vi.fn(),
  setAiProviderCredentials: vi.fn(),
}));

vi.mock("~/lib/domains/ai/providers/ollama", () => ({
  DEFAULT_OLLAMA_BASE_URL: "http://localhost:11434",
  inspectOllamaEndpoint: mocks.inspectOllamaEndpoint,
}));

vi.mock("~/lib/domains/ai/catalog", () => ({
  getAiCatalogSnapshot: vi.fn(async () => ({
    providers: {},
    models: {},
    source: "cache",
    updatedAt: undefined,
  })),
  listAiCatalogModels: vi.fn(() => []),
  listAiCatalogProviders: vi.fn(() => []),
  refreshAiCatalog: vi.fn(),
}));

vi.mock("~/lib/domains/ai/credentials", () => ({
  clearAiProviderCredentials: mocks.clearAiProviderCredentials,
  getAiCredentialStore: mocks.getAiCredentialStore,
  getAiProviderCredentials: mocks.getAiProviderCredentials,
  getMaskedAiCredentialState: vi.fn(() => undefined),
  setAiProviderCredentials: mocks.setAiProviderCredentials,
}));

vi.mock("~/lib/domains/ai/gateway", () => ({
  refreshAiGatewayProviderHealth: mocks.refreshAiGatewayProviderHealth,
}));

vi.mock("~/lib/domains/ai/openai-oauth", () => ({
  completeOpenAiDeviceAuthorization: mocks.completeOpenAiDeviceAuthorization,
  connectOpenAiOAuthWithPopup: mocks.connectOpenAiOAuthWithPopup,
  OPENAI_OAUTH_PROVIDER_ID: "openai",
  requestOpenAiDeviceAuthorization: mocks.requestOpenAiDeviceAuthorization,
}));

vi.mock("~/lib/domains/ai/health", () => ({
  getAiHealthStore: vi.fn(async () => ({})),
}));

vi.mock("~/lib/support/diagnostics/diagnostics-contract", () => ({
  buildDiagnosticsSummary: vi.fn(() => ({})),
}));

vi.mock("~/lib/support/observability/runtime-summary", () => ({
  getRuntimeSummary: mocks.getRuntimeSummary.mockImplementation(async () => ({
    providers: [],
    recentLogs: [],
    latestRoute: undefined,
    runtimeMode: "auto",
    startupMode: "auto",
    browserTarget: { family: "chrome" },
    currentPageSummary: { url: "https://example.test" },
    permissionSummary: {},
    cacheSummary: {
      capability: { entries: 0 },
      recipe: { entries: 0 },
      translation: { entries: 0 },
    },
    webllmCachedModels: [],
  })),
}));

vi.mock("~/lib/support/observability/runtime-actions", () => ({
  clearWasmNmtCaches: vi.fn(),
  connectWasmNmt: vi.fn(),
  connectWebLlm: vi.fn(),
  initializeWasmNmt: vi.fn(),
  initializeWebLlm: vi.fn(),
  openCurrentPageLanguageSwitcherHint: vi.fn(),
  retryWasmNmt: vi.fn(),
  retryWebLlm: vi.fn(),
  runResetAllSettings: vi.fn(),
  runResetCapabilityCache: vi.fn(),
  runResetProviderStates: vi.fn(),
  runResetRecipeCache: vi.fn(),
  runResetTranslationCache: vi.fn(),
  switchWebllmModel: vi.fn(),
  warmupWebLlm: vi.fn(),
}));

vi.mock("~/lib/platform/runtime/mode-manager", () => ({
  clearRuntimeModeOverride: vi.fn(),
}));

vi.mock("~/lib/domains/settings/store", () => ({
  getSettings: mocks.getSettings,
  setAutoFallback: vi.fn(),
  setAutoSwitchToDefaultLanguage: vi.fn(),
  setAutoVerify: vi.fn(),
  setCacheEnabled: vi.fn(),
  setDebug: vi.fn(),
  setDefaultPageBehavior: vi.fn(),
  setDefaultTargetLanguage: vi.fn(),
  setDetectionStrictness: vi.fn(),
  setDiagnosticsEnabled: vi.fn(),
  setActiveTranslationProvider: mocks.setActiveTranslationProvider,
  setLlmRecipeAssistEnabled: vi.fn(),
  setLocaleNormalizationStrategy: vi.fn(),
  setMaxCacheEntries: vi.fn(),
  setMaxRecentLogs: vi.fn(),
  setMaxRetry: vi.fn(),
  setMinConfidenceForSkippingLlm: vi.fn(),
  setNativeFirst: vi.fn(),
  setOllamaHealthCheckIntervalMinutes: vi.fn(),
  setPerformanceTracingEnabled: vi.fn(),
  setQualityStrategy: vi.fn(),
  setRecipeCacheEnabled: vi.fn(),
  setRecipeCacheTtlHours: vi.fn(),
  setShowFloatingSwitcher: vi.fn(),
  setSourceLanguage: vi.fn(),
  setStartupMode: vi.fn(),
  setThemePreference: vi.fn(),
  setTranslationCacheEnabled: vi.fn(),
  updateSettings: mocks.updateSettings,
}));

vi.mock("~/lib/domains/ai/settings-store", () => ({
  getAiSettings: mocks.getAiSettings,
  removeAiCustomProvider: vi.fn(),
  setAiCatalogMaxAgeHours: vi.fn(),
  setAiCustomProvider: vi.fn(),
  setAiDisabledProviders: vi.fn(),
  setAiEnabledProviders: vi.fn(),
  setAiProviderOverride: vi.fn(),
  setAiRetryCount: vi.fn(),
  setAiSmallModel: vi.fn(),
  setAiTimeout: vi.fn(),
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
  getActiveTranslationProviderId: (settings: {
    translationProvider: { selection: { activeProviderId: string } };
  }) => settings.translationProvider.selection.activeProviderId,
  getTranslationSettings: mocks.getTranslationSettings,
  setActiveTranslationProvider: mocks.setActiveTranslationProvider,
  setTranslationProviderConfigField: mocks.setTranslationProviderConfigField,
  setProviderBaseUrl: mocks.setProviderBaseUrl,
  setProviderContextWindow: mocks.setProviderContextWindow,
  setProviderEnabled: mocks.setProviderEnabled,
  setProviderModel: mocks.setProviderModel,
  setProviderTransport: mocks.setProviderTransport,
  setActiveTranslationProviderModel: vi.fn(),
}));

vi.mock("~/lib/support/runtime-policy", () => ({
  resolveRuntimePolicy: vi.fn(() => ({
    providerRuntime: {
      ollama: {
        autoDetect: false,
      },
    },
  })),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  setLightweightMode: vi.fn(),
}));

vi.mock("~/lib/domains/translation/provider-definitions", () => ({
  DEFAULT_LM_STUDIO_BASE_URL: "http://localhost:1234/v1",
  inferTranslationProviderDefinition: mocks.inferTranslationProviderDefinition.mockImplementation(
    () => ({
      configSchema: [],
    }),
  ),
}));

vi.mock("~/lib/domains/translation/providers/registry", () => ({
  getRegisteredTranslationProviders: mocks.getRegisteredTranslationProviders.mockImplementation(
    () => [],
  ),
  normalizeRegisteredTranslationProviderId: (providerId: string | undefined) => providerId,
}));

vi.mock("~/lib/domains/translation/selection", () => ({
  DEFAULT_TRANSLATION_PROVIDER_SETTINGS: {
    selection: {
      activeProviderId: "wasm-nmt",
    },
    providerConfigs: {},
  },
  getTranslationProviderConfig: mocks.getTranslationProviderConfig.mockImplementation(() => ({})),
}));

vi.mock("~/lib/domains/ai/runtime/healthcheck", () => ({
  normalizeBaseUrl: (baseUrl?: string, fallback = "http://localhost:11434") =>
    (baseUrl || fallback).replace(/\/+$/, ""),
  readJsonWithTimeout: mocks.readJsonWithTimeout,
}));

vi.mock("~/lib/domains/language/common-language-options", () => ({
  COMMON_LANGUAGE_OPTIONS: [],
}));

import {
  connectLocalServerProvider,
  connectOpenAiOAuthDeviceCodeValue,
  connectOpenAiOAuthValue,
  connectAiProviderApiKeyValue,
  disconnectAiProviderAction,
  requestOpenAiOAuthDeviceCodeAction,
  saveActiveTranslationProviderConfigFieldValue,
  saveActiveTranslationProviderValue,
} from "../app-settings-actions";
import { getAppSettingsSummary } from "../app-settings-summary";

describe("app settings module boundaries", () => {
  it("keeps summary and action exports separated", async () => {
    const [summaryModule, actionsModule] = await Promise.all([
      import("../app-settings-summary"),
      import("../app-settings-actions"),
    ]);

    expect("getAppSettingsSummary" in summaryModule).toBe(true);
    expect("saveDefaultLanguage" in summaryModule).toBe(false);
    expect("saveDefaultLanguage" in actionsModule).toBe(true);
    expect("getAppSettingsSummary" in actionsModule).toBe(false);
    expect("applyModePreset" in actionsModule).toBe(false);
  });
});

function createSettings() {
  return {
    ai: {
      smallModel: undefined,
      enabledProviders: [],
      disabledProviders: [],
      providerOverrides: {},
      customProviders: [],
      retryCount: 1,
      timeoutMs: 1_000,
      catalogMaxAgeHours: 24,
    },
    translationProvider: {
      selection: {
        activeProviderId: "microsoft-translator",
      },
      providerConfigs: {
        ollama: {
          enabled: true,
          transport: "http-api",
          baseUrl: "http://localhost:11434",
          model: "",
        },
        webllm: {
          enabled: true,
          transport: "browser-direct",
          loadPolicy: "manual",
          model: "",
        },
        "wasm-nmt": {
          enabled: true,
          transport: "browser-direct",
          loadPolicy: "on-select",
        },
      },
    },
    defaultTargetLanguage: "en",
    themePreference: "system",
    startupMode: "auto",
    nativeFirst: true,
    autoSwitchToDefaultLanguage: true,
    sourceLanguage: "auto",
    defaultPageBehavior: "unavailable-only",
    detectionStrictness: "balanced",
    localeNormalizationStrategy: "smart",
    minConfidenceForSkippingLlm: 0.7,
    llmRecipeAssistEnabled: true,
    debug: false,
    diagnosticsEnabled: true,
    performanceTracingEnabled: false,
    maxRecentLogs: 20,
    cacheEnabled: true,
    recipeCacheEnabled: true,
    translationCacheEnabled: true,
    recipeCacheTtlHours: 168,
    maxCacheEntries: 200,
    ollamaHealthCheckIntervalMinutes: 5,
  };
}

function createRuntimeSummary() {
  return {
    providers: [
      {
        id: "lmstudio",
        kind: "provider",
        name: "LM Studio",
        role: "Fallback provider",
        description: "Local OpenAI-compatible server",
        providerClass: "local-server",
        state: "ready",
        supported: true,
        actionLabel: "Ready",
        detail: "Ready",
        badges: ["local"],
      },
    ],
    recentLogs: [],
    latestRoute: undefined,
    runtimeMode: "auto",
    startupMode: "auto",
    browserTarget: { family: "chrome" },
    currentPageSummary: { url: "https://example.test" },
    permissionSummary: {},
    cacheSummary: {
      capability: { entries: 0 },
      recipe: { entries: 0 },
      translation: { entries: 0 },
    },
    webllmCachedModels: [],
  };
}

async function clearLocalServerInspectionCacheForTest(): Promise<void> {
  const summaryBuilder = await import("../app-settings-summary-builder");
  (
    summaryBuilder as {
      clearLocalServerInspectionCache?: () => void;
    }
  ).clearLocalServerInspectionCache?.();
}

describe("getAppSettingsSummary", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await clearLocalServerInspectionCacheForTest();
    mocks.getProviderSettingsEntry.mockImplementation((settings, providerId = "ollama") => {
      return settings.translationProvider.providerConfigs[providerId] ?? {};
    });
    const settings = {
      ...createSettings(),
      translationProvider: {
        selection: {
          activeProviderId: "lmstudio",
        },
        providerConfigs: {
          lmstudio: {
            enabled: true,
            transport: "http-api",
            baseUrl: "http://localhost:1234/v1",
            model: "",
          },
        },
      },
    };
    mocks.getSettings.mockResolvedValue(settings);
    mocks.getAiSettings.mockResolvedValue(settings.ai);
    mocks.getAiCredentialStore.mockResolvedValue({ providers: {} });
    mocks.getTranslationSettings.mockResolvedValue(settings);
    mocks.getRuntimeSummary.mockResolvedValue(createRuntimeSummary());
    mocks.getRegisteredTranslationProviders.mockReturnValue([{ id: "lmstudio" }]);
    mocks.inferTranslationProviderDefinition.mockReturnValue({
      configSchema: [
        {
          key: "model",
          label: "Model",
          description: "Model identifier",
          type: "model",
          required: true,
        },
      ],
    });
    mocks.getTranslationProviderConfig.mockReturnValue({
      baseUrl: "http://localhost:1234/v1",
      model: "",
    });
    mocks.readJsonWithTimeout.mockResolvedValue({
      models: [
        {
          type: "llm",
          key: "qwen2.5-7b-instruct",
          display_name: "Qwen 2.5 7B Instruct",
        },
        {
          type: "embedding",
          key: "text-embedding-nomic-embed-text-v1.5-embedding",
          display_name: "Nomic Embed Text v1.5",
        },
        {
          type: "llm",
          key: "deepseek-r1-distill-qwen-7b",
          display_name: "DeepSeek R1 Distill Qwen 7B",
        },
      ],
    });
  });

  it("reuses local server inspections until the configured health interval expires", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-01T00:00:00.000Z"));

    try {
      await getAppSettingsSummary();
      expect(mocks.inspectOllamaEndpoint).toHaveBeenCalledTimes(1);
      expect(mocks.readJsonWithTimeout).toHaveBeenCalledTimes(1);

      await getAppSettingsSummary();
      expect(mocks.inspectOllamaEndpoint).toHaveBeenCalledTimes(1);
      expect(mocks.readJsonWithTimeout).toHaveBeenCalledTimes(1);

      vi.setSystemTime(new Date("2026-06-01T00:05:01.000Z"));
      await getAppSettingsSummary();
      expect(mocks.inspectOllamaEndpoint).toHaveBeenCalledTimes(2);
      expect(mocks.readJsonWithTimeout).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("adds LM Studio model suggestions to selected fallback config fields", async () => {
    const summary = await getAppSettingsSummary();

    expect(mocks.readJsonWithTimeout).toHaveBeenCalledWith(
      "http://localhost:1234/api/v1/models",
      {
        method: "GET",
      },
      undefined,
      { reportErrors: false },
    );
    expect(summary.activeProviderConfigFields[0]?.suggestions).toEqual([
      "qwen2.5-7b-instruct",
      "deepseek-r1-distill-qwen-7b",
    ]);
    expect(summary.lmstudio).toEqual(
      expect.objectContaining({
        baseUrl: "http://localhost:1234/v1",
        reachable: true,
        detectedModel: "qwen2.5-7b-instruct",
        modelOptions: ["qwen2.5-7b-instruct", "deepseek-r1-distill-qwen-7b"],
      }),
    );
  });

  it("checks LM Studio local server without sending stored API keys", async () => {
    mocks.getAiCredentialStore.mockResolvedValueOnce({
      providers: {
        lmstudio: {
          apiKey: "local-secret",
        },
      },
    });

    await getAppSettingsSummary();

    expect(mocks.readJsonWithTimeout).toHaveBeenCalledWith(
      "http://localhost:1234/api/v1/models",
      {
        method: "GET",
      },
      undefined,
      { reportErrors: false },
    );
  });

  it("does not use detected Ollama models as the selected model", async () => {
    mocks.inspectOllamaEndpoint.mockResolvedValueOnce({
      available: true,
      detectedModel: "translatedgemma:latest",
      downloadedModels: [{ name: "translatedgemma:latest" }],
      message: "Detected local Ollama service.",
      models: ["translatedgemma:latest"],
      runningModels: [],
    } as any);

    const summary = await getAppSettingsSummary();

    expect(summary.ollama).toEqual(
      expect.objectContaining({
        detectedModel: "translatedgemma:latest",
        selectedModel: "",
      }),
    );
  });
});

describe("connectLocalServerProvider", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await clearLocalServerInspectionCacheForTest();
    const settings = {
      ...createSettings(),
      translationProvider: {
        selection: {
          activeProviderId: "lmstudio",
        },
        providerConfigs: {
          lmstudio: {
            enabled: true,
            transport: "http-api",
            baseUrl: "http://localhost:1234/v1",
            model: "",
          },
        },
      },
    };
    mocks.getSettings.mockResolvedValue(settings);
    mocks.getAiSettings.mockResolvedValue(settings.ai);
    mocks.getAiCredentialStore.mockResolvedValue({ providers: {} });
    mocks.getTranslationSettings.mockResolvedValue(settings);
    mocks.getRuntimeSummary.mockResolvedValue(createRuntimeSummary());
    mocks.getRegisteredTranslationProviders.mockReturnValue([{ id: "lmstudio" }]);
    mocks.inferTranslationProviderDefinition.mockReturnValue({
      configSchema: [],
    });
    mocks.getTranslationProviderConfig.mockReturnValue({
      baseUrl: "http://localhost:1234/v1",
      model: "",
    });
  });

  it("resolves when the LM Studio local server is reachable", async () => {
    mocks.readJsonWithTimeout.mockResolvedValue({
      models: [
        {
          type: "llm",
          key: "qwen2.5-7b-instruct",
        },
      ],
    });

    await expect(connectLocalServerProvider("lmstudio")).resolves.toEqual(
      expect.objectContaining({
        lmstudio: expect.objectContaining({
          reachable: true,
          detectedModel: "qwen2.5-7b-instruct",
        }),
      }),
    );
  });

  it("rejects with a start-server prompt when the LM Studio local server is unavailable", async () => {
    mocks.readJsonWithTimeout.mockResolvedValue(null);

    await expect(connectLocalServerProvider("lmstudio")).rejects.toThrow(
      "Start LM Studio local server",
    );
  });

  it("forces a fresh local server inspection when connecting after a cached miss", async () => {
    mocks.readJsonWithTimeout.mockResolvedValueOnce(null);

    const unavailableSummary = await getAppSettingsSummary();
    expect(unavailableSummary.lmstudio.reachable).toBe(false);

    mocks.readJsonWithTimeout.mockResolvedValue({
      models: [
        {
          type: "llm",
          key: "qwen2.5-7b-instruct",
        },
      ],
    });

    await expect(connectLocalServerProvider("lmstudio")).resolves.toEqual(
      expect.objectContaining({
        lmstudio: expect.objectContaining({
          reachable: true,
          detectedModel: "qwen2.5-7b-instruct",
        }),
      }),
    );
    expect(mocks.readJsonWithTimeout).toHaveBeenCalledTimes(2);
  });
});

describe("connectAiProviderApiKeyValue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const settings = createSettings();
    mocks.getSettings.mockResolvedValue(settings);
    mocks.getAiSettings.mockResolvedValue(settings.ai);
    mocks.getTranslationSettings.mockResolvedValue(settings);
    mocks.getRuntimeSummary.mockResolvedValue(createRuntimeSummary());
    mocks.getRegisteredTranslationProviders.mockReturnValue([]);
    mocks.getProviderSettingsEntry.mockImplementation(
      (settings, providerId) => settings.translationProvider.providerConfigs[providerId] ?? {},
    );
    mocks.getTranslationProviderConfig.mockReturnValue({});
    mocks.readJsonWithTimeout.mockResolvedValue(null);
    mocks.getAiProviderCredentials.mockResolvedValue(null);
  });

  it("saves an external provider API key and refreshes provider health", async () => {
    await connectAiProviderApiKeyValue("openai", " sk-openai ");

    expect(mocks.setAiProviderCredentials).toHaveBeenCalledWith("openai", {
      apiKey: "sk-openai",
      authMode: "api-key",
    });
    expect(mocks.refreshAiGatewayProviderHealth).toHaveBeenCalledWith("openai");
    expect(mocks.clearAiProviderCredentials).not.toHaveBeenCalled();
  });

  it("clears an empty external provider API key without refreshing provider health", async () => {
    await connectAiProviderApiKeyValue("openai", " ");

    expect(mocks.clearAiProviderCredentials).toHaveBeenCalledWith("openai");
    expect(mocks.setAiProviderCredentials).not.toHaveBeenCalled();
    expect(mocks.refreshAiGatewayProviderHealth).not.toHaveBeenCalled();
  });

  it("keeps the saved key when provider health refresh fails", async () => {
    mocks.refreshAiGatewayProviderHealth.mockRejectedValueOnce(new Error("Provider offline"));

    await expect(connectAiProviderApiKeyValue("openai", "sk-openai")).rejects.toThrow(
      "Provider offline",
    );

    expect(mocks.setAiProviderCredentials).toHaveBeenCalledWith("openai", {
      apiKey: "sk-openai",
      authMode: "api-key",
    });
    expect(mocks.clearAiProviderCredentials).not.toHaveBeenCalled();
  });

  it("preserves an existing OpenAI OAuth credential when saving an API key", async () => {
    mocks.getAiProviderCredentials.mockResolvedValue({
      oauth: {
        provider: "openai",
        accessToken: "access-token",
      },
      authMode: "oauth",
    });

    await connectAiProviderApiKeyValue("openai", "sk-openai");

    expect(mocks.setAiProviderCredentials).toHaveBeenCalledWith("openai", {
      apiKey: "sk-openai",
      oauth: {
        provider: "openai",
        accessToken: "access-token",
      },
      authMode: "api-key",
    });
  });
});

describe("OpenAI OAuth actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const settings = createSettings();
    mocks.getSettings.mockResolvedValue(settings);
    mocks.getAiSettings.mockResolvedValue(settings.ai);
    mocks.getTranslationSettings.mockResolvedValue(settings);
    mocks.getRuntimeSummary.mockResolvedValue(createRuntimeSummary());
    mocks.getRegisteredTranslationProviders.mockReturnValue([]);
    mocks.getProviderSettingsEntry.mockImplementation(
      (settings, providerId) => settings.translationProvider.providerConfigs[providerId] ?? {},
    );
    mocks.getTranslationProviderConfig.mockReturnValue({});
    mocks.readJsonWithTimeout.mockResolvedValue(null);
    mocks.getAiProviderCredentials.mockResolvedValue(null);
  });

  it("connects OpenAI OAuth and refreshes provider health", async () => {
    await connectOpenAiOAuthValue();

    expect(mocks.connectOpenAiOAuthWithPopup).toHaveBeenCalledOnce();
    expect(mocks.refreshAiGatewayProviderHealth).toHaveBeenCalledWith("openai");
  });

  it("exposes device-code OAuth start without mutating credentials", async () => {
    const authorization = {
      verificationUrl: "https://auth.openai.com/codex/device",
      userCode: "ABCD-1234",
      deviceAuthId: "device-123",
      intervalSeconds: 1,
      expiresAt: "2026-05-31T00:00:00.000Z",
    };
    mocks.requestOpenAiDeviceAuthorization.mockResolvedValue(authorization);

    await expect(requestOpenAiOAuthDeviceCodeAction()).resolves.toBe(authorization);
    expect(mocks.setAiProviderCredentials).not.toHaveBeenCalled();
  });

  it("completes device-code OAuth and refreshes provider health", async () => {
    const authorization = {
      verificationUrl: "https://auth.openai.com/codex/device",
      userCode: "ABCD-1234",
      deviceAuthId: "device-123",
      intervalSeconds: 1,
      expiresAt: "2026-05-31T00:00:00.000Z",
    };

    await connectOpenAiOAuthDeviceCodeValue(authorization);

    expect(mocks.completeOpenAiDeviceAuthorization).toHaveBeenCalledWith(authorization);
    expect(mocks.refreshAiGatewayProviderHealth).toHaveBeenCalledWith("openai");
  });

  it("disconnects OpenAI OAuth while preserving a saved API key", async () => {
    mocks.getAiProviderCredentials.mockResolvedValue({
      apiKey: "sk-openai",
      oauth: {
        provider: "openai",
        accessToken: "access-token",
      },
      authMode: "oauth",
    });

    await disconnectAiProviderAction("openai");

    expect(mocks.setAiProviderCredentials).toHaveBeenCalledWith("openai", {
      apiKey: "sk-openai",
      headers: undefined,
      authMode: "api-key",
    });
    expect(mocks.clearAiProviderCredentials).not.toHaveBeenCalled();
  });

  it("disconnects OpenAI API key while preserving OAuth when API key is active", async () => {
    mocks.getAiProviderCredentials.mockResolvedValue({
      apiKey: "sk-openai",
      oauth: {
        provider: "openai",
        accessToken: "access-token",
      },
      authMode: "api-key",
    });

    await disconnectAiProviderAction("openai");

    expect(mocks.setAiProviderCredentials).toHaveBeenCalledWith("openai", {
      headers: undefined,
      oauth: {
        provider: "openai",
        accessToken: "access-token",
      },
      authMode: "oauth",
    });
  });
});

describe("saveActiveTranslationProviderConfigFieldValue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const settings = createSettings();
    mocks.getSettings.mockResolvedValue(settings);
    mocks.getAiSettings.mockResolvedValue(settings.ai);
    mocks.getTranslationSettings.mockResolvedValue(settings);
    mocks.updateSettings.mockResolvedValue(settings);
  });

  it("persists API credential fields for translation API providers", async () => {
    await saveActiveTranslationProviderConfigFieldValue(
      "microsoft-translator",
      "apiKeyRef",
      "azure-key",
    );

    expect(mocks.setTranslationProviderConfigField).toHaveBeenCalledWith(
      "microsoft-translator",
      "apiKeyRef",
      "azure-key",
    );
  });

  it("persists provider region fields for translation API providers", async () => {
    await saveActiveTranslationProviderConfigFieldValue("microsoft-translator", "region", "eastus");

    expect(mocks.setTranslationProviderConfigField).toHaveBeenCalledWith(
      "microsoft-translator",
      "region",
      "eastus",
    );
  });

  it("persists selected provider model through provider config fields", async () => {
    await saveActiveTranslationProviderConfigFieldValue("ollama", "model", "llama3.2");

    expect(mocks.setTranslationProviderConfigField).toHaveBeenCalledWith(
      "ollama",
      "model",
      "llama3.2",
    );
  });

  it("applies provider selection as an exclusive fallback route", async () => {
    await saveActiveTranslationProviderValue("webllm");

    expect(mocks.setActiveTranslationProvider).toHaveBeenCalledWith("webllm");
  });
});
