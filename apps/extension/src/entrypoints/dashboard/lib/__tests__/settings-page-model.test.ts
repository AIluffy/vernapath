import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("../app-settings-summary", () => ({
  COMMON_LANGUAGE_OPTIONS: [
    { code: "en", label: "English" },
    { code: "zh-CN", label: "Chinese (Simplified)" },
  ],
  MODE_PRESETS: {
    lite: {
      id: "lite",
      title: "Lite",
      description: "Lite",
      useCase: "Fast",
      strategy: "Fast",
    },
    balanced: {
      id: "balanced",
      title: "Balanced",
      description: "Balanced",
      useCase: "Daily",
      strategy: "Balanced",
    },
    quality: {
      id: "quality",
      title: "Quality",
      description: "Quality",
      useCase: "Quality",
      strategy: "Quality",
    },
  },
  START_BEHAVIOR_OPTIONS: [
    { value: "lite", label: "Minimal" },
    { value: "auto", label: "Adaptive" },
    { value: "enhanced", label: "Eager" },
  ],
  THEME_OPTIONS: [
    { value: "system", label: "System" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
  ],
}));

import { applySettingsSectionPatch, buildSettingsPageModel } from "../settings-page-model";

describe("settings page model", () => {
  const summary: any = {
    settings: {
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
      minConfidenceForSkippingLlm: 0.74,
      showFloatingSwitcher: true,
      llmRecipeAssistEnabled: true,
      fallbackTranslation: {
        selection: {
          selectedProviderId: "ollama",
        },
      },
      debug: false,
      diagnosticsEnabled: true,
      performanceTracingEnabled: true,
      maxRecentLogs: 20,
      cacheEnabled: true,
      recipeCacheEnabled: true,
      translationCacheEnabled: true,
      webllmEnabled: true,
      webllmAutoWarmup: false,
      preferredWebllmModel: "SmolLM2-360M-Instruct-q4f16_1-MLC",
      recipeCacheTtlHours: 168,
      maxCacheEntries: 200,
      ollamaHealthCheckIntervalMinutes: 5,
      wasmNmtEnabled: true,
      wasmNmtAutoInitialize: false,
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
    fallbackTranslationMode: "auto-fallback",
    fallbackProviderDefinition: {
      id: "ollama",
      name: "Ollama",
      role: "Fallback provider",
      description: "Local server",
      providerClass: "local-server",
      badges: ["local"],
    },
    fallbackProviderConfigFields: [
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
        updatedAt: new Date().toISOString(),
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
      message: "Ready",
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
        updatedAt: new Date().toISOString(),
      },
      releaseChecklist: [
        { id: "blocked-1", status: "blocked", title: "Blocked", severity: "high" },
        { id: "review-1", status: "needs-review", title: "Review", severity: "medium" },
      ],
    },
  };

  it("builds section models with grouped data", () => {
    const model = buildSettingsPageModel(summary, {
      webllmModelOptions: [
        {
          value: "SmolLM2-360M-Instruct-q4f16_1-MLC",
          label: "SmolLM2 360M Instruct q4f16_1",
          vram: 376.06,
          contextWindow: 4096,
          lowResource: true,
          family: "SmolLM2",
        },
      ],
    });

    expect(model.general.defaultTargetLanguage).toBe("en");
    expect(model.readinessLabel).toBe("1 environment issue need attention");
    expect(model.language.sourceLanguage).toBe("auto");
    expect(model.fallback.fallbackProviderDefinition?.id).toBe("ollama");
    expect(model.providersExperimental.customProviders.mygateway.baseUrl).toBe(
      "https://example.com/v1",
    );
    expect(model.cacheExperimental.recipeCacheTtlHours).toBe(168);
    expect(model.webllm.modelOptions[0].lowResource).toBe(true);
    expect(model.webllm.state.state).toBe("download-required");
    expect(model.webllm.enabled).toBe(true);
    expect(model.webllm.cachedModels).toContain("SmolLM2-360M-Instruct-q4f16_1-MLC");
  });

  it("classifies experimental items into provider and cache groups", () => {
    const model = buildSettingsPageModel(summary);

    expect(model.providersExperimental.systemProviders).toHaveLength(1);
    expect(model.providersExperimental.managedProviders).toHaveLength(1);
    expect(model.cacheExperimental.wasmNmtEnabled).toBe(true);
  });

  it("uses the preferred WebLLM model while catalog options are still loading", () => {
    const model = buildSettingsPageModel(summary);

    expect(model.webllm.model).toBe("SmolLM2-360M-Instruct-q4f16_1-MLC");
    expect(model.webllm.modelOptions).toEqual([
      expect.objectContaining({
        value: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        label: "SmolLM2-360M-Instruct-q4f16_1-MLC",
      }),
    ]);
  });

  it("renders the WebLLM fallback model field as a select when catalog options are available", () => {
    const model = buildSettingsPageModel(
      {
        ...summary,
        settings: {
          ...summary.settings,
          fallbackTranslation: {
            selection: {
              selectedProviderId: "webllm",
            },
          },
        },
        fallbackProviderDefinition: {
          id: "webllm",
          name: "WebLLM",
          role: "Browser runtime fallback",
          description: "Browser model",
          providerClass: "Browser Runtime",
          badges: ["browser"],
        },
        fallbackProviderConfigFields: [
          {
            key: "model",
            label: "Model",
            description: "Model identifier",
            type: "model",
            required: true,
            value: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
          },
        ],
      },
      {
        webllmModelOptions: [
          {
            value: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
            label: "Llama 3.2 1B Instruct",
            vram: 879,
            contextWindow: 4096,
            lowResource: true,
            family: "Llama",
          },
        ],
      },
    );

    expect(model.fallback.fallbackProviderConfigFields[0]).toEqual(
      expect.objectContaining({
        control: "select",
        selectOptions: [
          {
            value: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
            label: "Llama 3.2 1B Instruct",
          },
        ],
      }),
    );
  });

  it("exposes WebLLM fallback model loading progress when the selected model is initializing", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        fallbackTranslation: {
          selection: {
            selectedProviderId: "webllm",
          },
        },
      },
      fallbackProviderDefinition: {
        id: "webllm",
        name: "WebLLM",
        role: "Browser runtime fallback",
        description: "Browser model",
        providerClass: "Browser Runtime",
        badges: ["browser"],
      },
      fallbackProviderConfigFields: [
        {
          key: "model",
          label: "Model",
          description: "Model identifier",
          type: "model",
          required: true,
          value: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        },
      ],
      runtime: {
        ...summary.runtime,
        webllmRuntimeState: {
          ...summary.runtime.webllmRuntimeState,
          state: "initializing",
          model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
          progress: 0.42,
          progressLabel: "Loading model shards",
          progressElapsedMs: 3250,
        },
      },
    });

    expect(model.fallback.webllmModelLoad).toEqual(
      expect.objectContaining({
        action: null,
        busy: true,
        cached: false,
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        progressLabel: "Loading model shards",
        progressPercent: 42,
        ready: false,
        status: "initializing",
      }),
    );
  });

  it("asks the fallback page to load WebLLM when the selected model is not loaded", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        fallbackTranslation: {
          selection: {
            selectedProviderId: "webllm",
          },
        },
      },
      fallbackProviderDefinition: {
        id: "webllm",
        name: "WebLLM",
        role: "Browser runtime fallback",
        description: "Browser model",
        providerClass: "Browser Runtime",
        badges: ["browser"],
      },
      fallbackProviderConfigFields: [
        {
          key: "model",
          label: "Model",
          description: "Model identifier",
          type: "model",
          required: true,
          value: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        },
      ],
      runtime: {
        ...summary.runtime,
        webllmRuntimeState: {
          ...summary.runtime.webllmRuntimeState,
          state: "ready",
          model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
          warmedUpAt: new Date().toISOString(),
        },
      },
      webllmCachedModels: ["Llama-3.2-1B-Instruct-q4f16_1-MLC"],
    });

    expect(model.fallback.webllmModelLoad).toEqual(
      expect.objectContaining({
        action: "initialize",
        actionLabel: "Load model",
        busy: false,
        cached: true,
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        ready: false,
        status: "download-required",
      }),
    );
  });

  it("exposes WASM NMT language-pair loading progress when selected as fallback", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        defaultTargetLanguage: "zh-CN",
        fallbackTranslation: {
          selection: {
            selectedProviderId: "wasm-nmt",
          },
        },
      },
      fallbackProviderDefinition: {
        id: "wasm-nmt",
        name: "WASM NMT",
        role: "Offline baseline fallback",
        description: "Offline translation",
        providerClass: "Offline Engine",
        badges: ["offline"],
      },
      fallbackProviderConfigFields: [],
      runtime: {
        ...summary.runtime,
        currentLanguagePair: {
          source: "en",
          target: "zh-CN",
        },
        wasmNmtRuntimeState: {
          state: "downloading",
          supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
          cachedLanguagePairs: [],
          activePair: { source: "en", target: "zh-CN" },
          registryUrl: "https://example.com/index.json",
          progress: 0.58,
          progressLabel: "Downloaded 2/4 Bergamot model assets.",
          updatedAt: "2026-05-20T00:00:00.000Z",
        },
      },
    });

    expect(model.fallback.wasmNmtModelLoad).toEqual(
      expect.objectContaining({
        action: null,
        busy: true,
        cached: false,
        pairLabel: "en -> zh-CN",
        progressLabel: "Downloaded 2/4 Bergamot model assets.",
        progressPercent: 58,
        ready: false,
        status: "downloading",
      }),
    );
  });

  it("asks the fallback page to load WASM NMT when the selected language pair is not cached", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        defaultTargetLanguage: "zh-CN",
        fallbackTranslation: {
          selection: {
            selectedProviderId: "wasm-nmt",
          },
        },
      },
      fallbackProviderDefinition: {
        id: "wasm-nmt",
        name: "WASM NMT",
        role: "Offline baseline fallback",
        description: "Offline translation",
        providerClass: "Offline Engine",
        badges: ["offline"],
      },
      fallbackProviderConfigFields: [],
      runtime: {
        ...summary.runtime,
        currentLanguagePair: {
          source: "en",
          target: "zh-CN",
        },
        wasmNmtRuntimeState: {
          state: "download-required",
          supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
          cachedLanguagePairs: [],
          registryUrl: "https://example.com/index.json",
          updatedAt: "2026-05-20T00:00:00.000Z",
        },
      },
    });

    expect(model.fallback.wasmNmtModelLoad).toEqual(
      expect.objectContaining({
        action: "initialize",
        actionLabel: "Download language pair",
        busy: false,
        cached: false,
        pairLabel: "en -> zh-CN",
        ready: false,
        status: "download-required",
      }),
    );
  });

  it("filters unrelated fields when applying a section patch", () => {
    const next = applySettingsSectionPatch(
      {
        defaultTargetLanguage: "en",
        themePreference: "system",
        defaultMode: "balanced",
        startupMode: "auto",
        nativeFirst: true,
        autoSwitchToDefaultLanguage: true,
        cacheEnabled: true,
      } as any,
      "general",
      {
        defaultTargetLanguage: "zh-CN",
        cacheEnabled: false,
      } as any,
    );

    expect(next.defaultTargetLanguage).toBe("zh-CN");
    expect(next.cacheEnabled).toBe(true);
  });
});
