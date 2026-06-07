type FixtureRecord = Record<string, any>;

function isRecord(value: unknown): value is FixtureRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mergeFixture<T>(base: T, overrides: unknown): T {
  if (!isRecord(base) || !isRecord(overrides)) {
    return overrides === undefined ? base : (overrides as T);
  }

  const merged: FixtureRecord = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    merged[key] =
      isRecord(value) && isRecord(merged[key]) ? mergeFixture(merged[key], value) : value;
  }

  return merged as T;
}

function createBaseDashboardSettingsSummary() {
  const now = new Date().toISOString();

  return {
    settings: {
      defaultTargetLanguage: "en",
      themePreference: "system",
      startupMode: "auto",
      nativeFirst: true,
      autoSwitchToDefaultLanguage: true,
      sourceLanguage: "auto",
      defaultPageBehavior: "unavailable-only",
      detectionStrictness: "balanced",
      localeNormalizationStrategy: "smart",
      minConfidenceForSkippingLlm: 0.74,
      llmRecipeAssistEnabled: true,
      autoFallback: true,
      translationProvider: {
        selection: {
          activeProviderId: "ollama",
        },
        providerConfigs: {
          ollama: {
            enabled: true,
            transport: "http-api",
            baseUrl: "http://127.0.0.1:11434",
            model: "llama3.2",
            loadPolicy: "on-select",
            contextWindow: 8192,
          },
          webllm: {
            enabled: true,
            transport: "browser-direct",
            model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
            loadPolicy: "manual",
          },
          lmstudio: {
            enabled: false,
            transport: "http-api",
            baseUrl: "http://localhost:1234/v1",
            model: "qwen2.5",
          },
          gateway: {
            enabled: false,
            transport: "http-api",
            baseUrl: "https://gateway.example.com/v1",
            model: "gpt-4.1-mini",
          },
          "wasm-nmt": {
            enabled: true,
            transport: "local-runtime",
            loadPolicy: "on-select",
            registryUrl: "https://example.com/index.json",
          },
        },
      },
      debug: false,
      diagnosticsEnabled: true,
      performanceTracingEnabled: true,
      maxRecentLogs: 20,
      cacheEnabled: true,
      recipeCacheEnabled: true,
      translationCacheEnabled: true,
      recipeCacheTtlHours: 168,
      maxCacheEntries: 200,
      ollamaHealthCheckIntervalMinutes: 5,
      ai: {
        customProviders: {
          mygateway: {
            providerId: "mygateway",
            label: "My Gateway",
            baseUrl: "https://example.com/v1",
          },
        },
      },
    },
    activeProviderDefinition: {
      id: "ollama",
      name: "Ollama",
      role: "Fallback provider",
      description: "Local server",
      providerClass: "local-server",
      badges: ["local"],
    },
    activeProviderConfigFields: [
      {
        key: "baseUrl",
        label: "Base URL",
        description: "HTTP endpoint",
        type: "url",
        required: true,
        value: "http://127.0.0.1:11434",
      },
    ],
    providers: [
      {
        id: "native-site-switch",
        kind: "system",
        name: "Native switch",
        role: "System",
        description: "Native language switch",
        state: "ready",
        supported: true,
        actionLabel: "Available",
        detail: "Ready",
        badges: [],
      },
      {
        id: "ollama",
        kind: "provider",
        name: "Ollama",
        role: "Fallback provider",
        description: "Local server",
        providerClass: "local-server",
        state: "ready",
        supported: true,
        badges: ["local"],
        transport: "http-api",
        detail: "Ready",
      },
      {
        id: "webllm",
        kind: "provider",
        name: "WebLLM",
        role: "Browser runtime fallback",
        description: "Browser model",
        providerClass: "Browser Runtime",
        state: "checking",
        supported: true,
        isRemote: false,
        badges: ["local", "browser"],
        transport: "browser-direct",
        detail: "Model needs loading",
      },
      {
        id: "lmstudio",
        kind: "provider",
        name: "LM Studio",
        role: "Local OpenAI-compatible fallback",
        description: "Local OpenAI-compatible server",
        providerClass: "OpenAI-compatible",
        state: "checking",
        supported: true,
        isRemote: false,
        badges: ["local"],
        transport: "http-api",
        detail: "Configured endpoint",
      },
      {
        id: "gateway",
        kind: "provider",
        name: "Hosted LLM routing",
        role: "Hosted LLM fallback",
        description: "Remote model gateway",
        providerClass: "Gateway",
        state: "checking",
        supported: true,
        isRemote: true,
        badges: ["remote"],
        transport: "http-api",
        detail: "Configured gateway",
      },
      {
        id: "wasm-nmt",
        kind: "provider",
        name: "WASM NMT",
        role: "Offline baseline fallback",
        description: "Offline translation",
        providerClass: "Offline Engine",
        state: "checking",
        supported: true,
        isRemote: false,
        badges: ["offline"],
        transport: "local-runtime",
        detail: "Ready to load a pair",
      },
    ],
    ai: {
      smallModel: "webllm/model",
      enabledProviders: ["ollama"],
      disabledProviders: ["gateway"],
      retryCount: 2,
      timeoutMs: 1500,
      catalogMaxAgeHours: 24,
      catalog: {
        source: "cache",
        updatedAt: now,
        providerCount: 2,
        modelCount: 3,
      },
      modelOptions: [],
      providers: [],
    },
    ollama: {
      baseUrl: "http://127.0.0.1",
      port: "11434",
      autoDetect: true,
      reachable: true,
      modelOptions: [],
      selectedModel: "",
      runningModels: [],
      downloadedModels: [],
      message: "Ready",
    },
    lmstudio: {
      baseUrl: "http://localhost:1234/v1",
      reachable: false,
      modelOptions: [],
      selectedModel: "",
      message: "No reachable LM Studio service detected.",
    },
    webllmCachedModels: ["SmolLM2-360M-Instruct-q4f16_1-MLC"],
    diagnostics: {
      providerSummary: [],
      runtimeSummary: {
        latestRoute: "native",
        selectedProvider: "ollama",
        runtimeMode: "enhanced",
        startupMode: "auto",
        browserFamily: "chromium",
        currentPageUrl: "https://example.com",
        permissionStatus: "Ready",
      },
      recentErrors: [],
      cacheStats: [],
    },
    runtime: {
      webllmRuntimeState: {
        state: "download-required",
        model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        supported: true,
        host: "none",
        transport: "none",
        updatedAt: now,
      },
      releaseChecklist: [
        { id: "blocked-1", status: "blocked", title: "Blocked", severity: "high" },
        { id: "review-1", status: "needs-review", title: "Review", severity: "medium" },
      ],
    },
  };
}

export type DashboardSettingsSummaryFixture = any;

export function createDashboardSettingsSummary(
  overrides: FixtureRecord = {},
): DashboardSettingsSummaryFixture {
  return mergeFixture(createBaseDashboardSettingsSummary(), overrides);
}
