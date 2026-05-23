import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  updateSettings: vi.fn(),
  getAiSettings: vi.fn(),
  getSettings: vi.fn(),
  getTranslationSettings: vi.fn(),
  getProviderSettingsEntry: vi.fn(),
  setFallbackProviderConfigField: vi.fn(),
  setFallbackTranslationMode: vi.fn(),
  setExclusiveFallbackProvider: vi.fn(),
  getRuntimeSummary: vi.fn(),
  inferTranslationProviderDefinition: vi.fn(),
  getRegisteredTranslationProviders: vi.fn(),
  getFallbackProviderConfig: vi.fn(),
  readJsonWithTimeout: vi.fn(),
}));

vi.mock("~/lib/domains/ai/providers/ollama", () => ({
  DEFAULT_OLLAMA_BASE_URL: "http://localhost:11434",
  inspectOllamaEndpoint: vi.fn(async () => ({
    available: false,
    detectedModel: undefined,
    message: "Not checked",
    models: [],
  })),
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
  clearAiProviderCredentials: vi.fn(),
  getAiCredentialStore: vi.fn(async () => ({})),
  getMaskedAiCredentialState: vi.fn(() => undefined),
  setAiProviderCredentials: vi.fn(),
}));

vi.mock("~/lib/domains/ai/gateway", () => ({
  refreshAiGatewayProviderHealth: vi.fn(),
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
  switchPreferredWebllmModel: vi.fn(),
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
  setDefaultMode: vi.fn(),
  setDefaultPageBehavior: vi.fn(),
  setDefaultTargetLanguage: vi.fn(),
  setDetectionStrictness: vi.fn(),
  setDiagnosticsEnabled: vi.fn(),
  setExclusiveFallbackProvider: mocks.setExclusiveFallbackProvider,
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
  getSelectedFallbackProviderId: (settings: {
    fallbackTranslation: { selection: { selectedProviderId: string } };
  }) => settings.fallbackTranslation.selection.selectedProviderId,
  getTranslationSettings: mocks.getTranslationSettings,
  setExclusiveFallbackProvider: mocks.setExclusiveFallbackProvider,
  setFallbackProviderConfigField: mocks.setFallbackProviderConfigField,
  setFallbackTranslationMode: mocks.setFallbackTranslationMode,
  setOllamaAutoDetect: vi.fn(),
  setOllamaBaseUrl: vi.fn(),
  setPreferredOllamaModel: vi.fn(),
  setProviderBaseUrl: vi.fn(),
  setProviderEnabled: vi.fn(),
  setProviderModel: vi.fn(),
  setProviderTransport: vi.fn(),
  setSelectedFallbackModel: vi.fn(),
  setSelectedFallbackProvider: vi.fn(),
  setWasmNmtAutoInitialize: vi.fn(),
  setWasmNmtEnabled: vi.fn(),
  setWebllmAutoWarmup: vi.fn(),
  setWebllmEnabled: vi.fn(),
}));

vi.mock("~/lib/support/runtime-policy", () => ({
  resolveRuntimePolicy: vi.fn(() => ({
    translation: {
      fallbackMode: "strict-selected-provider",
    },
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

vi.mock("~/lib/domains/translation/providers/base", () => ({
  getRegisteredTranslationProviders: mocks.getRegisteredTranslationProviders.mockImplementation(
    () => [],
  ),
  normalizeRegisteredTranslationProviderId: (providerId: string | undefined) => providerId,
}));

vi.mock("~/lib/domains/translation/selection", () => ({
  DEFAULT_FALLBACK_TRANSLATION_SETTINGS: {
    mode: "strict-selected-provider",
    selection: {
      selectedProviderId: "ollama",
    },
    providerConfigs: {},
  },
  getFallbackProviderConfig: mocks.getFallbackProviderConfig.mockImplementation(() => ({})),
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
  applyModePreset,
  getAppSettingsSummary,
  saveSelectedFallbackProviderConfigFieldValue,
  saveSelectedFallbackProviderValue,
} from "../app-settings-service";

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
    fallbackTranslation: {
      mode: "strict-selected-provider",
      selection: {
        selectedProviderId: "microsoft-translator",
      },
      providerConfigs: {},
    },
    defaultTargetLanguage: "en",
    themePreference: "system",
    defaultMode: "balanced",
    startupMode: "auto",
    nativeFirst: true,
    autoSwitchToDefaultLanguage: true,
    sourceLanguage: "auto",
    defaultPageBehavior: "unavailable-only",
    detectionStrictness: "balanced",
    localeNormalizationStrategy: "smart",
    minConfidenceForSkippingLlm: 0.7,
    showFloatingSwitcher: true,
    llmRecipeAssistEnabled: true,
    debug: false,
    diagnosticsEnabled: true,
    performanceTracingEnabled: false,
    maxRecentLogs: 20,
    cacheEnabled: true,
    recipeCacheEnabled: true,
    translationCacheEnabled: true,
    webllmEnabled: true,
    webllmAutoWarmup: false,
    preferredWebllmModel: "",
    recipeCacheTtlHours: 168,
    maxCacheEntries: 200,
    ollamaHealthCheckIntervalMinutes: 5,
    wasmNmtEnabled: true,
    wasmNmtAutoInitialize: false,
    ollamaBaseUrl: "http://localhost:11434",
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

describe("getAppSettingsSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getProviderSettingsEntry.mockImplementation((settings, providerId = "ollama") => {
      if (providerId === "ollama") {
        return {
          baseUrl: settings.ollamaBaseUrl,
          model: "",
        };
      }

      return settings.fallbackTranslation.providerConfigs[providerId] ?? {};
    });
    const settings = {
      ...createSettings(),
      fallbackTranslation: {
        mode: "strict-selected-provider",
        selection: {
          selectedProviderId: "lmstudio",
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
    mocks.getFallbackProviderConfig.mockReturnValue({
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

  it("adds LM Studio model suggestions to selected fallback config fields", async () => {
    const summary = await getAppSettingsSummary();

    expect(mocks.readJsonWithTimeout).toHaveBeenCalledWith("http://localhost:1234/api/v1/models", {
      method: "GET",
    });
    expect(summary.fallbackProviderConfigFields[0]?.suggestions).toEqual([
      "qwen2.5-7b-instruct",
      "deepseek-r1-distill-qwen-7b",
    ]);
  });
});

describe("saveSelectedFallbackProviderConfigFieldValue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const settings = createSettings();
    mocks.getSettings.mockResolvedValue(settings);
    mocks.getAiSettings.mockResolvedValue(settings.ai);
    mocks.getTranslationSettings.mockResolvedValue(settings);
    mocks.updateSettings.mockResolvedValue(settings);
  });

  it("persists API credential fields for translation API providers", async () => {
    await saveSelectedFallbackProviderConfigFieldValue(
      "microsoft-translator",
      "apiKeyRef",
      "azure-key",
    );

    expect(mocks.setFallbackProviderConfigField).toHaveBeenCalledWith(
      "microsoft-translator",
      "apiKeyRef",
      "azure-key",
    );
  });

  it("persists provider region fields for translation API providers", async () => {
    await saveSelectedFallbackProviderConfigFieldValue("microsoft-translator", "region", "eastus");

    expect(mocks.setFallbackProviderConfigField).toHaveBeenCalledWith(
      "microsoft-translator",
      "region",
      "eastus",
    );
  });

  it("applies provider selection as an exclusive fallback route", async () => {
    await saveSelectedFallbackProviderValue("webllm");

    expect(mocks.setExclusiveFallbackProvider).toHaveBeenCalledWith("webllm");
  });
});

describe("applyModePreset", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const settings = createSettings();
    mocks.getSettings.mockResolvedValue(settings);
    mocks.getAiSettings.mockResolvedValue(settings.ai);
    mocks.getTranslationSettings.mockResolvedValue(settings);
    mocks.updateSettings.mockResolvedValue(settings);
  });

  it("preserves the user's selected fallback provider when applying global mode presets", async () => {
    await applyModePreset("balanced");

    expect(mocks.updateSettings).toHaveBeenCalledWith({
      startupMode: "auto",
    });
    expect(mocks.setFallbackTranslationMode).toHaveBeenCalledWith("auto-fallback");
  });
});
