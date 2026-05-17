import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  updateSettings: vi.fn(),
  getSettings: vi.fn(),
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
  getRuntimeSummary: vi.fn(async () => ({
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

vi.mock("~/lib/platform/storage/settings", () => ({
  getProviderSettingsEntry: vi.fn(() => ({
    baseUrl: "http://localhost:11434",
    model: "",
  })),
  getSettings: mocks.getSettings,
  removeAiCustomProvider: vi.fn(),
  setAiCatalogMaxAgeHours: vi.fn(),
  setAiCustomProvider: vi.fn(),
  setAiDisabledProviders: vi.fn(),
  setAiEnabledProviders: vi.fn(),
  setAiProviderOverride: vi.fn(),
  setAiRetryCount: vi.fn(),
  setAiSmallModel: vi.fn(),
  setAiTimeout: vi.fn(),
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
  setFallbackTranslationMode: vi.fn(),
  setLlmRecipeAssistEnabled: vi.fn(),
  setLocaleNormalizationStrategy: vi.fn(),
  setMaxCacheEntries: vi.fn(),
  setMaxRecentLogs: vi.fn(),
  setMaxRetry: vi.fn(),
  setMinConfidenceForSkippingLlm: vi.fn(),
  setNativeFirst: vi.fn(),
  setOllamaAutoDetect: vi.fn(),
  setOllamaBaseUrl: vi.fn(),
  setOllamaHealthCheckIntervalMinutes: vi.fn(),
  setPerformanceTracingEnabled: vi.fn(),
  setProviderBaseUrl: vi.fn(),
  setProviderEnabled: vi.fn(),
  setProviderModel: vi.fn(),
  setPreferredOllamaModel: vi.fn(),
  setProviderTransport: vi.fn(),
  setQualityStrategy: vi.fn(),
  setRecipeCacheEnabled: vi.fn(),
  setRecipeCacheTtlHours: vi.fn(),
  setShowFloatingSwitcher: vi.fn(),
  setSourceLanguage: vi.fn(),
  setStartupMode: vi.fn(),
  setSelectedFallbackModel: vi.fn(),
  setSelectedFallbackProvider: vi.fn(),
  setThemePreference: vi.fn(),
  setTranslationCacheEnabled: vi.fn(),
  setWasmNmtAutoInitialize: vi.fn(),
  setWasmNmtEnabled: vi.fn(),
  setWebllmAutoWarmup: vi.fn(),
  setWebllmEnabled: vi.fn(),
  updateSettings: mocks.updateSettings,
}));

vi.mock("~/lib/domains/settings/index", () => ({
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
  inferTranslationProviderDefinition: vi.fn(() => ({
    configSchema: [],
  })),
}));

vi.mock("~/lib/domains/translation/providers/base", () => ({
  getRegisteredTranslationProviders: vi.fn(() => []),
  normalizeRegisteredTranslationProviderId: (providerId: string | undefined) => providerId,
}));

vi.mock("~/lib/domains/translation/selection", () => ({
  getFallbackProviderConfig: vi.fn(() => ({})),
}));

vi.mock("~/lib/domains/language/common-language-options", () => ({
  COMMON_LANGUAGE_OPTIONS: [],
}));

import { saveSelectedFallbackProviderConfigFieldValue } from "../app-settings-service";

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
  };
}

describe("saveSelectedFallbackProviderConfigFieldValue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSettings.mockResolvedValue(createSettings());
    mocks.updateSettings.mockResolvedValue(createSettings());
  });

  it("persists API credential fields for translation API providers", async () => {
    await saveSelectedFallbackProviderConfigFieldValue(
      "microsoft-translator",
      "apiKeyRef",
      "azure-key",
    );

    expect(mocks.updateSettings).toHaveBeenCalledWith({
      fallbackTranslation: {
        providerConfigs: {
          "microsoft-translator": {
            apiKeyRef: "azure-key",
          },
        },
      },
    });
  });

  it("persists provider region fields for translation API providers", async () => {
    await saveSelectedFallbackProviderConfigFieldValue("microsoft-translator", "region", "eastus");

    expect(mocks.updateSettings).toHaveBeenCalledWith({
      fallbackTranslation: {
        providerConfigs: {
          "microsoft-translator": {
            region: "eastus",
          },
        },
      },
    });
  });
});
