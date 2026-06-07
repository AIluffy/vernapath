import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("../app-settings-summary", () => ({
  COMMON_LANGUAGE_OPTIONS: [
    { code: "en", label: "English" },
    { code: "zh-CN", label: "Chinese (Simplified)" },
  ],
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

import { createDashboardTranslator } from "../dashboard-i18n";
import { applySettingsSectionPatch, buildSettingsPageModel } from "../settings-page-model";

describe("settings page model", () => {
  const summary: any = {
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
        name: "AI Gateway",
        role: "Remote gateway fallback",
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
        updatedAt: new Date().toISOString(),
      },
      releaseChecklist: [
        { id: "blocked-1", status: "blocked", title: "Blocked", severity: "high" },
        { id: "review-1", status: "needs-review", title: "Review", severity: "medium" },
      ],
    },
  };

  it("keeps the public settings page model shape stable", () => {
    const model = buildSettingsPageModel(summary);

    expect(Object.keys(model)).toEqual([
      "readinessLabel",
      "basic",
      "general",
      "language",
      "fallback",
      "webllm",
      "diagnostics",
      "providerWorkspace",
      "providersExperimental",
      "cacheExperimental",
    ]);
    expect(Object.keys(model.basic)).toEqual(["language", "behavior", "privacy"]);
    expect(Object.keys(model.basic.language)).toEqual([
      "defaultTargetLanguage",
      "sourceLanguage",
      "targetLanguageOptions",
      "sourceLanguageOptions",
    ]);
    expect(Object.keys(model.basic.behavior)).toEqual([
      "offerSwitchWhenSiteSupportsTargetLanguage",
      "useSiteLanguageWhenAvailable",
    ]);
    expect(Object.keys(model.basic.privacy)).toEqual([
      "preferLocalTranslation",
      "askBeforeUsingRemoteProviders",
      "selectedTranslationEngineLabel",
      "localTranslationEngineId",
      "remoteTranslationEngineId",
    ]);
    expect(Object.keys(model.general)).toEqual([
      "defaultTargetLanguage",
      "themePreference",
      "startupMode",
      "nativeFirst",
      "autoSwitchToDefaultLanguage",
      "themeOptions",
      "startupBehaviorOptions",
      "languageOptions",
    ]);
    expect(Object.keys(model.language)).toEqual([
      "sourceLanguage",
      "defaultPageBehavior",
      "detectionStrictness",
      "localeNormalizationStrategy",
      "minConfidenceForSkippingLlm",
      "llmRecipeAssistEnabled",
      "sourceLanguageOptions",
      "defaultPageBehaviorOptions",
      "detectionOptions",
      "normalizationOptions",
    ]);
    expect(Object.keys(model.fallback)).toEqual([
      "nativeFirst",
      "activeProviderId",
      "activeProviderName",
      "translationProviderOptions",
      "providerGroups",
      "activeProviderDefinition",
      "activeProviderConfigFields",
      "webllmModelLoad",
      "wasmNmtModelLoad",
    ]);
    expect(Object.keys(model.webllm)).toEqual([
      "enabled",
      "selectedAsActiveProvider",
      "autoWarmup",
      "model",
      "modelOptions",
      "state",
      "cachedModels",
    ]);
    expect(Object.keys(model.diagnostics)).toEqual([
      "health",
      "debug",
      "diagnosticsEnabled",
      "performanceTracingEnabled",
      "maxRecentLogs",
    ]);
    expect(Object.keys(model.providerWorkspace)).toEqual([
      "activeProviderId",
      "cards",
      "configItems",
    ]);
    expect(Object.keys(model.providersExperimental)).toEqual([
      "nativeFirst",
      "systemProviders",
      "managedProviders",
      "activeTranslationProvider",
      "activeProviderDefinition",
      "ai",
      "ollama",
      "customProviders",
    ]);
    expect(Object.keys(model.cacheExperimental)).toEqual([
      "startupMode",
      "startupBehaviorOptions",
      "cacheStats",
      "cacheEnabled",
      "recipeCacheEnabled",
      "translationCacheEnabled",
      "recipeCacheTtlHours",
      "maxCacheEntries",
      "ollamaHealthCheckIntervalMinutes",
      "wasmNmtProviderEnabled",
      "wasmNmtAutoLoad",
    ]);
  });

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
    expect(model.general).not.toHaveProperty("defaultMode");
    expect(model.general).not.toHaveProperty("modePresetOptions");
    expect(model.basic.language.defaultTargetLanguage).toBe("en");
    expect(model.basic.language.sourceLanguage).toBe("auto");
    expect(model.basic.behavior.offerSwitchWhenSiteSupportsTargetLanguage).toBe(true);
    expect(model.basic.behavior.useSiteLanguageWhenAvailable).toBe(true);
    expect(model.basic.privacy.preferLocalTranslation).toBe(true);
    expect(model.basic.privacy.askBeforeUsingRemoteProviders).toBe(false);
    expect(model.basic.privacy.selectedTranslationEngineLabel).toBe("Ollama");
    expect(model.basic.privacy).not.toHaveProperty("nativeFirst");
    expect(model.basic.privacy).not.toHaveProperty("translationProvider");
    expect(model.readinessLabel).toBe("1 environment issue needs attention");
    expect(model.language.sourceLanguage).toBe("auto");
    expect(model.fallback.activeProviderDefinition?.id).toBe("ollama");
    expect(model.providersExperimental.customProviders.mygateway.baseUrl).toBe(
      "https://example.com/v1",
    );
    expect(model.cacheExperimental.startupMode).toBe("auto");
    expect(model.cacheExperimental.startupBehaviorOptions).toEqual([
      expect.objectContaining({ value: "lite", label: "Minimal" }),
      expect.objectContaining({ value: "auto", label: "Adaptive" }),
      expect.objectContaining({ value: "enhanced", label: "Eager" }),
    ]);
    expect(model.cacheExperimental.recipeCacheTtlHours).toBe(168);
    expect(model.webllm.modelOptions[0].lowResource).toBe(true);
    expect(model.webllm.state.state).toBe("download-required");
    expect(model.webllm.enabled).toBe(true);
    expect(model.webllm.cachedModels).toContain("SmolLM2-360M-Instruct-q4f16_1-MLC");
  });

  it("removes automatic detection from source language options", () => {
    const model = buildSettingsPageModel(summary);

    expect(model.basic.language.sourceLanguageOptions).not.toContainEqual(
      expect.objectContaining({ code: "auto" }),
    );
    expect(model.language.sourceLanguageOptions).not.toContainEqual(
      expect.objectContaining({ code: "auto" }),
    );
    expect(model.basic.language.sourceLanguageOptions).toContainEqual(
      expect.objectContaining({ code: "en" }),
    );
  });

  it("localizes model-derived labels without changing stable provider ids", () => {
    const model = buildSettingsPageModel(summary, {
      i18n: createDashboardTranslator("zh-CN"),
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

    expect(model.readinessLabel).toBe("1 个环境问题需要处理");
    expect(model.general.themeOptions.map((option) => option.label)).toEqual([
      "跟随系统",
      "浅色",
      "深色",
    ]);
    expect(model.basic.language.targetLanguageOptions).toContainEqual({
      code: "zh-CN",
      label: "简体中文",
    });
    expect(model.fallback.activeProviderConfigFields[0]).toEqual(
      expect.objectContaining({
        key: "baseUrl",
        hint: "HTTP endpoint 必填。",
      }),
    );

    const localLlm = model.fallback.providerGroups.find((group) => group.id === "local-llm");
    expect(localLlm).toEqual(
      expect.objectContaining({
        id: "local-llm",
        label: "本地 LLM",
      }),
    );
    expect(localLlm?.providers.map((provider) => provider.id)).toEqual([
      "ollama",
      "webllm",
      "lmstudio",
    ]);

    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );
    expect(webllmConfig?.webllmConnection?.models[0]).toEqual(
      expect.objectContaining({
        value: "gemini-nano",
        label: "Gemini Nano",
        browserEmbedded: true,
        detailLabel: "Chrome embedded model",
        statusLabel: "已下载",
      }),
    );
    expect(webllmConfig?.webllmConnection?.models[1]).toEqual(
      expect.objectContaining({
        value: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        contextLabel: "4,096 token 上下文",
        sizeLabel: "376 MB",
      }),
    );
    expect(model.providerWorkspace.cards.find((card) => card.providerId === "webllm")).toEqual(
      expect.objectContaining({
        providerId: "webllm",
        connectLabel: "连接",
      }),
    );
  });

  it("classifies experimental items into provider and cache groups", () => {
    const model = buildSettingsPageModel(summary);

    expect(model.providersExperimental.systemProviders).toHaveLength(1);
    expect(model.providersExperimental.managedProviders.map((provider) => provider.id)).toContain(
      "lmstudio",
    );
    expect(model.cacheExperimental.wasmNmtProviderEnabled).toBe(true);
  });

  it("groups translation providers and exposes non-active provider configuration", () => {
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

    const localLlm = model.fallback.providerGroups.find((group) => group.id === "local-llm");
    const remoteLlm = model.fallback.providerGroups.find((group) => group.id === "remote-llm");
    const offline = model.fallback.providerGroups.find((group) => group.id === "offline");

    expect(localLlm?.providers.map((provider) => provider.id)).toEqual([
      "ollama",
      "webllm",
      "lmstudio",
    ]);
    expect(remoteLlm?.providers.map((provider) => provider.id)).toEqual(["gateway"]);
    expect(offline?.providers.map((provider) => provider.id)).toEqual(["wasm-nmt"]);

    const lmstudio = localLlm?.providers.find((provider) => provider.id === "lmstudio");
    expect(lmstudio).toEqual(
      expect.objectContaining({
        isActive: false,
        groupId: "local-llm",
      }),
    );
    expect(lmstudio?.configFields.map((field) => field.key)).toEqual([
      "baseUrl",
      "model",
      "loadPolicy",
    ]);
    expect(lmstudio?.configFields.find((field) => field.key === "model")).toEqual(
      expect.objectContaining({
        control: "input",
        value: "qwen2.5",
      }),
    );

    const webllm = localLlm?.providers.find((provider) => provider.id === "webllm");
    expect(webllm?.configFields.map((field) => field.key)).not.toContain("transport");
    expect(webllm?.configFields.map((field) => field.key)).toEqual(["loadPolicy", "prompt"]);
    expect(webllm?.configFields.find((field) => field.key === "prompt")).toEqual(
      expect.objectContaining({
        placeholder:
          "Translate the user-provided text only. Return only the translated result, with no explanation, labels, quotes, or repeated input.",
      }),
    );
    expect(webllm?.webllmModelLoad).toEqual(expect.objectContaining({ model: webllm?.model }));
    expect(
      offline?.providers
        .find((provider) => provider.id === "wasm-nmt")
        ?.configFields.map((field) => field.key),
    ).toEqual(["loadPolicy", "registryUrl"]);
  });

  it("disables TartuNLP provider selection when the configured language pair is unsupported", () => {
    const model = buildSettingsPageModel({
      ...summary,
      providers: [
        ...summary.providers,
        {
          id: "tartu-nlp",
          kind: "provider",
          name: "TartuNLP",
          role: "Free public endpoint",
          description: "TartuNLP public endpoint",
          providerClass: "Cloud API",
          state: "ready",
          supported: true,
          isRemote: true,
          badges: ["remote"],
          transport: "browser-direct",
          detail: "Ready",
        },
      ],
      settings: {
        ...summary.settings,
        sourceLanguage: "en",
        defaultTargetLanguage: "zh-CN",
        translationProvider: {
          ...summary.settings.translationProvider,
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            "tartu-nlp": {
              enabled: true,
              transport: "browser-direct",
            },
          },
        },
      },
    });

    const tartuNlpCard = model.providerWorkspace.cards.find(
      (card) => card.providerId === "tartu-nlp",
    );

    expect(tartuNlpCard).toEqual(
      expect.objectContaining({
        providerId: "tartu-nlp",
        selectable: false,
        disabledReason:
          "TartuNLP cannot translate en -> zh-CN. It supports only en, et, de, lt, lv, fi, ru, no, hu, se and requires a detected source language.",
      }),
    );
  });

  it("keeps TartuNLP provider selectable when the configured language pair is supported", () => {
    const model = buildSettingsPageModel({
      ...summary,
      providers: [
        ...summary.providers,
        {
          id: "tartu-nlp",
          kind: "provider",
          name: "TartuNLP",
          role: "Free public endpoint",
          description: "TartuNLP public endpoint",
          providerClass: "Cloud API",
          state: "ready",
          supported: true,
          isRemote: true,
          badges: ["remote"],
          transport: "browser-direct",
          detail: "Ready",
        },
      ],
      settings: {
        ...summary.settings,
        sourceLanguage: "en-US",
        defaultTargetLanguage: "et",
        translationProvider: {
          ...summary.settings.translationProvider,
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            "tartu-nlp": {
              enabled: true,
              transport: "browser-direct",
            },
          },
        },
      },
    });

    const tartuNlpCard = model.providerWorkspace.cards.find(
      (card) => card.providerId === "tartu-nlp",
    );

    expect(tartuNlpCard).toEqual(
      expect.objectContaining({
        providerId: "tartu-nlp",
        selectable: true,
      }),
    );
    expect(tartuNlpCard?.disabledReason).toBeUndefined();
  });

  it("uses the current page source language before disabling TartuNLP for auto source settings", () => {
    const model = buildSettingsPageModel({
      ...summary,
      providers: [
        ...summary.providers,
        {
          id: "tartu-nlp",
          kind: "provider",
          name: "TartuNLP",
          role: "Free public endpoint",
          description: "TartuNLP public endpoint",
          providerClass: "Cloud API",
          state: "ready",
          supported: true,
          isRemote: true,
          badges: ["remote"],
          transport: "browser-direct",
          detail: "Ready",
        },
      ],
      settings: {
        ...summary.settings,
        sourceLanguage: "auto",
        defaultTargetLanguage: "et",
        translationProvider: {
          ...summary.settings.translationProvider,
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            "tartu-nlp": {
              enabled: true,
              transport: "browser-direct",
            },
          },
        },
      },
      runtime: {
        ...summary.runtime,
        currentLanguagePair: {
          source: "en",
          target: "et",
        },
      },
    });

    const tartuNlpCard = model.providerWorkspace.cards.find(
      (card) => card.providerId === "tartu-nlp",
    );

    expect(tartuNlpCard).toEqual(
      expect.objectContaining({
        providerId: "tartu-nlp",
        selectable: true,
      }),
    );
    expect(tartuNlpCard?.disabledReason).toBeUndefined();
  });

  it("builds a provider-centric workspace without showing AI Gateway as a provider row", () => {
    const model = buildSettingsPageModel({
      ...summary,
      ai: {
        ...summary.ai,
        providers: [
          {
            id: "gateway",
            label: "AI Gateway",
            transport: "http-api",
            catalogSource: "local-overlay",
            baseUrl: "https://gateway.example.com/v1",
            defaultModel: "gateway/gpt-4.1-mini",
            enabled: false,
            explicitlyDisabled: true,
            selectedAsSmall: false,
            isCustom: false,
            availableModels: ["gpt-4.1-mini"],
            models: [],
            credential: { hasApiKey: false, headerCount: 0 },
            healthStatus: "checking",
          },
          {
            id: "openai",
            label: "OpenAI",
            transport: "http-api",
            catalogSource: "models.dev",
            baseUrl: "https://api.openai.com/v1",
            defaultModel: "openai/gpt-4.1-mini",
            enabled: true,
            explicitlyDisabled: false,
            selectedAsSmall: true,
            isCustom: false,
            availableModels: ["gpt-4.1-mini"],
            models: [],
            credential: { hasApiKey: true, apiKeyMasked: "sk***42", headerCount: 0 },
            healthStatus: "offline",
            healthError: "Provider health check failed",
          },
        ],
      },
    });

    expect(model.providerWorkspace.cards[0]?.providerId).toBe("wasm-nmt");
    expect(model.providerWorkspace.activeProviderId).toBe("ollama");
    expect(model.providerWorkspace.cards.map((card) => card.providerId)).toEqual(
      expect.arrayContaining(["wasm-nmt", "ollama", "openai"]),
    );
    expect(
      model.providerWorkspace.cards.filter((card) => card.providerId === "gateway"),
    ).toHaveLength(0);
    expect(model.providerWorkspace.configItems.map((item) => item.providerId)).toEqual(
      model.providerWorkspace.cards.map((card) => card.providerId),
    );
    expect(model.providerWorkspace.configItems[0]?.providerId).toBe("wasm-nmt");
    expect(model.providerWorkspace.configItems.some((item) => item.providerId === "gateway")).toBe(
      false,
    );

    const openAiConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "openai",
    );
    expect(openAiConfig).toEqual(
      expect.objectContaining({
        providerId: "openai",
        translationProvider: null,
        aiProvider: expect.objectContaining({ id: "openai" }),
      }),
    );
    expect(model.providerWorkspace.cards.find((card) => card.providerId === "openai")).toEqual(
      expect.objectContaining({
        connected: true,
        connectLabel: "Connected",
        statusLabel: "Not connected",
      }),
    );
  });

  it("shows disconnected state for external AI providers without stored credentials", () => {
    const model = buildSettingsPageModel({
      ...summary,
      ai: {
        ...summary.ai,
        providers: [
          {
            id: "openai",
            label: "OpenAI",
            transport: "http-api",
            catalogSource: "models.dev",
            baseUrl: "https://api.openai.com/v1",
            defaultModel: "openai/gpt-4.1-mini",
            enabled: true,
            explicitlyDisabled: false,
            selectedAsSmall: false,
            isCustom: false,
            availableModels: ["gpt-4.1-mini"],
            models: [],
            credential: { hasApiKey: false, headerCount: 0 },
            healthStatus: "ready",
          },
        ],
      },
    });

    expect(model.providerWorkspace.cards.find((card) => card.providerId === "openai")).toEqual(
      expect.objectContaining({
        connected: false,
        connectLabel: "Connect",
      }),
    );
  });

  it("uses local server connection checks for Ollama and LM Studio instead of API keys", () => {
    const model = buildSettingsPageModel({
      ...summary,
      ai: {
        ...summary.ai,
        providers: [
          {
            id: "ollama",
            label: "Ollama",
            transport: "http-api",
            catalogSource: "local-overlay",
            baseUrl: "http://localhost:11434",
            defaultModel: "ollama/llama3.2",
            enabled: true,
            explicitlyDisabled: false,
            selectedAsSmall: false,
            isCustom: false,
            availableModels: ["llama3.2"],
            models: [],
            credential: { hasApiKey: false, headerCount: 0 },
            healthStatus: "offline",
          },
          {
            id: "lmstudio",
            label: "LM Studio",
            transport: "http-api",
            catalogSource: "local-overlay",
            baseUrl: "http://localhost:1234/v1",
            defaultModel: "lmstudio/qwen2.5",
            enabled: true,
            explicitlyDisabled: false,
            selectedAsSmall: false,
            isCustom: true,
            availableModels: ["qwen2.5"],
            models: [],
            credential: { hasApiKey: false, headerCount: 0 },
            healthStatus: "offline",
          },
        ],
      },
      ollama: {
        ...summary.ollama,
        reachable: false,
        message: "No reachable Ollama service detected at http://localhost:11434.",
      },
      lmstudio: {
        ...summary.lmstudio,
        reachable: false,
        message: "No reachable LM Studio service detected at http://localhost:1234/v1.",
      },
    });

    const ollamaCard = model.providerWorkspace.cards.find((card) => card.providerId === "ollama");
    const ollamaConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "ollama",
    );
    const lmstudioCard = model.providerWorkspace.cards.find(
      (card) => card.providerId === "lmstudio",
    );
    const lmstudioConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "lmstudio",
    );

    expect(ollamaCard).toEqual(
      expect.objectContaining({
        connectKind: "local-server",
        connected: false,
        connectLabel: "Connect",
      }),
    );
    expect(ollamaConfig?.connect).toEqual(
      expect.objectContaining({
        kind: "local-server",
        primaryLabel: "Check local server",
        hasCredential: false,
      }),
    );
    expect(ollamaConfig?.connect.description).toContain("local server");
    expect(lmstudioCard).toEqual(
      expect.objectContaining({
        connectKind: "local-server",
        connected: false,
        connectLabel: "Connect",
      }),
    );
    expect(lmstudioConfig?.connect).toEqual(
      expect.objectContaining({
        kind: "local-server",
        primaryLabel: "Check local server",
        hasCredential: false,
      }),
    );
    expect(lmstudioConfig?.connect.description).toContain("local server");
  });

  it("exposes Ollama connection panel data with API endpoint and model metadata", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        translationProvider: {
          ...summary.settings.translationProvider,
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            ollama: {
              ...summary.settings.translationProvider.providerConfigs.ollama,
              baseUrl: "http://localhost:11434",
            },
          },
        },
      },
      ollama: {
        ...summary.ollama,
        baseUrl: "http://localhost:11434",
        reachable: true,
        selectedModel: "qwen3:8b",
        modelOptions: ["qwen3:8b", "llama3.2:3b"],
        runningModels: [
          {
            name: "qwen3:8b",
            sizeLabel: "4.87 GB",
            sizeVramLabel: "1 GB",
          },
        ],
        downloadedModels: [
          {
            name: "qwen3:8b",
            sizeLabel: "4.87 GB",
          },
          {
            name: "llama3.2:3b",
            sizeLabel: "3.07 GB",
          },
        ],
      },
    });

    const ollamaConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "ollama",
    );

    expect(ollamaConfig?.ollamaConnection).toEqual(
      expect.objectContaining({
        apiEndpoint: "http://localhost:11434/api",
        contextWindowEnabled: true,
        contextWindowValue: 8192,
        contextWindowMin: 512,
        reachable: true,
        discoverUrl: "https://ollama.com/library",
      }),
    );
    expect(ollamaConfig?.ollamaConnection?.runningModels).toEqual([
      expect.objectContaining({
        name: "qwen3:8b",
        sizeLabel: "4.87 GB",
        sizeVramLabel: "1 GB",
        selected: true,
        selectable: true,
        deleteDisabled: true,
      }),
    ]);
    expect(ollamaConfig?.ollamaConnection?.downloadedModels).toEqual([
      expect.objectContaining({
        name: "qwen3:8b",
        selected: true,
        selectable: true,
        deleteDisabled: true,
      }),
      expect.objectContaining({
        name: "llama3.2:3b",
        selected: false,
        selectable: true,
        deleteDisabled: true,
      }),
    ]);
  });

  it("exposes LM Studio connection panel data with native API endpoint and model rows", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        translationProvider: {
          ...summary.settings.translationProvider,
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            lmstudio: {
              ...summary.settings.translationProvider.providerConfigs.lmstudio,
              baseUrl: "http://localhost:1234/v1",
              model: "qwen2.5-7b-instruct",
            },
          },
        },
      },
      lmstudio: {
        ...summary.lmstudio,
        baseUrl: "http://localhost:1234/api/v1",
        reachable: true,
        selectedModel: "qwen2.5-7b-instruct",
        modelOptions: ["qwen2.5-7b-instruct", "deepseek-r1-distill-qwen-7b"],
        detectedModel: "qwen2.5-7b-instruct",
        message: "Detected LM Studio service.",
      },
    });

    const lmstudioConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "lmstudio",
    );

    expect(lmstudioConfig?.lmstudioConnection).toEqual(
      expect.objectContaining({
        providerId: "lmstudio",
        providerLabel: "LM Studio",
        apiEndpoint: "http://localhost:1234/api/v1",
        apiEndpointPlaceholder: "http://localhost:1234/api/v1",
        reachable: true,
        discoverUrl: "https://lmstudio.ai/docs/developer/rest",
      }),
    );
    expect(lmstudioConfig?.lmstudioConnection?.modelSections).toEqual([
      expect.objectContaining({
        id: "available",
        label: "Available models",
        models: [
          expect.objectContaining({
            name: "qwen2.5-7b-instruct",
            selected: true,
            selectable: true,
            deleteDisabled: true,
          }),
          expect.objectContaining({
            name: "deepseek-r1-distill-qwen-7b",
            selected: false,
            selectable: true,
            deleteDisabled: true,
          }),
        ],
      }),
    ]);
  });

  it("does not default Ollama to a downloaded model when no model is selected", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        translationProvider: {
          ...summary.settings.translationProvider,
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            ollama: {
              ...summary.settings.translationProvider.providerConfigs.ollama,
              model: "",
            },
          },
        },
      },
      ollama: {
        ...summary.ollama,
        reachable: true,
        selectedModel: "",
        modelOptions: ["translatedgemma:latest", "qwen3:8b"],
        runningModels: [],
        downloadedModels: [
          {
            name: "translatedgemma:latest",
            sizeLabel: "3.07 GB",
          },
          {
            name: "qwen3:8b",
            sizeLabel: "4.87 GB",
          },
        ],
      },
    });

    const ollamaConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "ollama",
    );

    expect(ollamaConfig?.ollamaConnection).toEqual(
      expect.objectContaining({
        selectedModel: "",
      }),
    );
    expect(ollamaConfig?.ollamaConnection?.downloadedModels).toEqual([
      expect.objectContaining({ name: "translatedgemma:latest", selected: false }),
      expect.objectContaining({ name: "qwen3:8b", selected: false }),
    ]);
  });

  it("exposes WebLLM connection model rows for select and manual load actions", () => {
    const webllmModelOptions = [
      {
        value: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        label: "SmolLM2 360M Instruct q4f16_1",
        vram: 376.06,
        contextWindow: 4096,
        lowResource: true,
        family: "SmolLM2",
      },
      {
        value: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        label: "Qwen2.5 1.5B Instruct q4f16_1",
        vram: 1536,
        contextWindow: 8192,
        lowResource: false,
        family: "Qwen2.5",
      },
    ];
    const model = buildSettingsPageModel(summary, { webllmModelOptions });

    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );

    expect(webllmConfig?.webllmConnection).toEqual(
      expect.objectContaining({
        selectedModel: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        runtimeModel: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        discoverUrl: "https://webllm.mlc.ai/docs/user/",
      }),
    );
    expect(webllmConfig?.webllmConnection?.effectiveSystemPrompt).toContain(
      "Translate the user-provided text only.",
    );
    expect(webllmConfig?.webllmConnection?.effectiveSystemPrompt).toContain(
      "Translate only the user message.",
    );
    expect(webllmConfig?.webllmConnection?.effectiveSystemPrompt).toContain("Target language: en.");
    expect(webllmConfig?.webllmConnection?.models).toEqual([
      expect.objectContaining({
        value: "gemini-nano",
        label: "Gemini Nano",
        browserEmbedded: true,
        cached: true,
        selected: false,
        selectable: true,
        action: null,
      }),
      expect.objectContaining({
        value: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        sizeLabel: "376 MB",
        contextLabel: "4,096 token context",
        cached: true,
        selected: true,
        runtimeSelected: true,
        selectable: true,
        action: "initialize",
        actionLabel: "Load model",
      }),
      expect.objectContaining({
        value: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        sizeLabel: "1.5 GB",
        contextLabel: "8,192 token context",
        cached: false,
        selected: false,
        selectable: true,
        action: null,
      }),
    ]);
  });

  it("does not re-add oversized WebLLM models from selected or runtime state", () => {
    const model = buildSettingsPageModel(
      {
        ...summary,
        settings: {
          ...summary.settings,
          translationProvider: {
            ...summary.settings.translationProvider,
            providerConfigs: {
              ...summary.settings.translationProvider.providerConfigs,
              webllm: {
                ...summary.settings.translationProvider.providerConfigs.webllm,
                model: "DeepSeek-R1-Distill-Qwen-7B-q4f16_1-MLC",
              },
            },
          },
        },
        runtime: {
          ...summary.runtime,
          webllmRuntimeState: {
            ...summary.runtime.webllmRuntimeState,
            model: "DeepSeek-R1-Distill-Qwen-7B-q4f16_1-MLC",
          },
        },
      },
      {
        webllmModelOptions: [
          {
            value: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
            label: "Qwen2.5 1.5B Instruct q4f16_1",
            vram: 1629.75,
            contextWindow: 4096,
            lowResource: true,
            family: "Qwen2.5",
          },
          {
            value: "DeepSeek-R1-Distill-Qwen-7B-q4f16_1-MLC",
            label: "DeepSeek R1 Distill Qwen 7B q4f16_1",
            vram: 5106.67,
            contextWindow: 4096,
            lowResource: false,
            family: "DeepSeek-R1-Distill-Qwen",
          },
        ],
      },
    );

    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );

    expect(webllmConfig?.webllmConnection?.models.map((item) => item.value)).not.toContain(
      "DeepSeek-R1-Distill-Qwen-7B-q4f16_1-MLC",
    );
  });

  it("disables Gemini Nano when the browser AI support check is unsupported", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        translationProvider: {
          ...summary.settings.translationProvider,
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            webllm: {
              ...summary.settings.translationProvider.providerConfigs.webllm,
              model: "gemini-nano",
            },
          },
        },
      },
      runtime: {
        ...summary.runtime,
        webllmRuntimeState: {
          state: "unsupported",
          model: "gemini-nano",
          supported: false,
          host: "none",
          transport: "none",
          lastError: "Chrome embedded Gemini Nano is not exposed in this browser context.",
          updatedAt: new Date().toISOString(),
        },
      },
    });

    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );
    const geminiNano = webllmConfig?.webllmConnection?.models[0];

    expect(webllmConfig?.translationProvider?.webllmModelLoad).toEqual(
      expect.objectContaining({
        model: "gemini-nano",
        status: "unsupported",
        ready: false,
        action: null,
      }),
    );
    expect(geminiNano).toEqual(
      expect.objectContaining({
        value: "gemini-nano",
        selected: true,
        selectable: false,
        action: null,
        disabledReason: "Chrome embedded Gemini Nano is not exposed in this browser context.",
        disabledHelp:
          "Enable chrome://flags/#optimization-guide-on-device-model and chrome://flags/#prompt-api-for-gemini-nano, restart Chrome, then refresh status. Chrome desktop with sufficient disk, RAM, or GPU resources is required.",
      }),
    );
  });

  it("omits the generic WebLLM model config field because Browser models handles selection", () => {
    const model = buildSettingsPageModel(summary, {
      webllmModelOptions: [
        {
          value: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
          label: "Qwen2.5 1.5B Instruct q4f16_1",
          vram: 1536,
          contextWindow: 8192,
          lowResource: false,
          family: "Qwen2.5",
        },
      ],
    });

    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );

    expect(webllmConfig?.translationProvider?.configFields.map((field) => field.key)).not.toContain(
      "model",
    );
    expect(webllmConfig?.webllmConnection?.models).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          value: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
          selected: false,
          selectable: true,
        }),
        expect.objectContaining({
          value: "SmolLM2-360M-Instruct-q4f16_1-MLC",
          selected: true,
          selectable: true,
        }),
      ]),
    );
  });

  it("keeps WebLLM Browser models in catalog order when the selected model changes", () => {
    const model = buildSettingsPageModel(
      {
        ...summary,
        settings: {
          ...summary.settings,
          translationProvider: {
            ...summary.settings.translationProvider,
            providerConfigs: {
              ...summary.settings.translationProvider.providerConfigs,
              webllm: {
                ...summary.settings.translationProvider.providerConfigs.webllm,
                model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
              },
            },
          },
        },
        webllmCachedModels: [],
        runtime: {
          ...summary.runtime,
          webllmRuntimeState: {
            ...summary.runtime.webllmRuntimeState,
            model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
          },
        },
      },
      {
        webllmModelOptions: [
          {
            value: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
            label: "Qwen2.5 0.5B Instruct q4f16_1",
            vram: 945,
            contextWindow: 4096,
            lowResource: true,
            family: "Qwen2.5",
          },
          {
            value: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
            label: "Qwen2.5 1.5B Instruct q4f16_1",
            vram: 1629.75,
            contextWindow: 4096,
            lowResource: true,
            family: "Qwen2.5",
          },
          {
            value: "Qwen2-0.5B-Instruct-q4f16_1-MLC",
            label: "Qwen2 0.5B Instruct q4f16_1",
            vram: 945,
            contextWindow: 4096,
            lowResource: true,
            family: "Qwen2",
          },
        ],
      },
    );

    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );

    expect(webllmConfig?.webllmConnection?.models.map((item) => item.value)).toEqual([
      "gemini-nano",
      "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
      "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
      "Qwen2-0.5B-Instruct-q4f16_1-MLC",
    ]);
    expect(webllmConfig?.webllmConnection?.models[2]).toEqual(
      expect.objectContaining({
        value: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        selected: true,
      }),
    );
  });

  it("marks the selected WebLLM connection row as manually downloadable when it is not cached", () => {
    const model = buildSettingsPageModel(
      {
        ...summary,
        webllmCachedModels: [],
      },
      {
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
      },
    );

    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );

    const selectedModel = webllmConfig?.webllmConnection?.models.find((item) => item.selected);
    expect(selectedModel).toEqual(
      expect.objectContaining({
        cached: false,
        selected: true,
        action: "download",
        actionLabel: "Download model",
      }),
    );
  });

  it("uses a disabled default context window value when Ollama has no custom setting", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        translationProvider: {
          ...summary.settings.translationProvider,
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            ollama: {
              ...summary.settings.translationProvider.providerConfigs.ollama,
              contextWindow: undefined,
            },
          },
        },
      },
    });

    const ollamaConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "ollama",
    );

    expect(ollamaConfig?.ollamaConnection).toEqual(
      expect.objectContaining({
        contextWindowEnabled: false,
        contextWindowValue: 8192,
        contextWindowMin: 512,
      }),
    );
  });

  it("marks OpenAI connected from OAuth credentials even when health is offline", () => {
    const model = buildSettingsPageModel({
      ...summary,
      ai: {
        ...summary.ai,
        providers: [
          {
            id: "openai",
            label: "OpenAI",
            transport: "http-api",
            catalogSource: "models.dev",
            baseUrl: "https://api.openai.com/v1",
            defaultModel: "openai/gpt-4.1-mini",
            enabled: true,
            explicitlyDisabled: false,
            selectedAsSmall: false,
            isCustom: false,
            availableModels: ["gpt-4.1-mini"],
            models: [],
            credential: {
              hasApiKey: false,
              hasOAuth: true,
              oauthProvider: "openai",
              oauthExpiresAt: "2026-05-31T00:00:00.000Z",
              authMode: "oauth",
              headerCount: 0,
            },
            healthStatus: "offline",
            healthError: "Reconnect required",
          },
        ],
      },
    });

    const openAiCard = model.providerWorkspace.cards.find((card) => card.providerId === "openai");
    const openAiConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "openai",
    );

    expect(openAiCard).toEqual(
      expect.objectContaining({
        connected: true,
        connectLabel: "Connected",
        badges: expect.arrayContaining(["OAuth"]),
        statusLabel: "Not connected",
      }),
    );
    expect(openAiConfig?.connect).toEqual(
      expect.objectContaining({
        kind: "ai-api-key",
        hasCredential: true,
        hasOAuthCredential: true,
        authMode: "oauth",
      }),
    );
  });

  it("keeps runtime radio selection separate from connection state", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        translationProvider: {
          ...summary.settings.translationProvider,
          selection: {
            activeProviderId: "webllm",
          },
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            ollama: {
              ...summary.settings.translationProvider.providerConfigs.ollama,
              enabled: false,
            },
            webllm: {
              ...summary.settings.translationProvider.providerConfigs.webllm,
              enabled: true,
            },
          },
        },
      },
      providers: summary.providers.map((provider: any) =>
        provider.id === "webllm"
          ? {
              ...provider,
              state: "download-required",
              isEnabled: true,
            }
          : provider,
      ),
      runtime: {
        ...summary.runtime,
        webllmRuntimeState: {
          state: "download-required",
          model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
          supported: true,
          host: "none",
          transport: "none",
          updatedAt: new Date().toISOString(),
        },
      },
    });

    const webllmCard = model.providerWorkspace.cards.find((card) => card.providerId === "webllm");
    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );

    expect(webllmCard).toEqual(
      expect.objectContaining({
        isActiveTranslationProvider: true,
        connected: false,
        connectLabel: "Connect",
      }),
    );
    expect(webllmConfig?.connect).toEqual(
      expect.objectContaining({
        kind: "runtime",
        hasCredential: false,
      }),
    );
  });

  it("marks local server providers connected from endpoint health without selecting them", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        translationProvider: {
          ...summary.settings.translationProvider,
          selection: {
            activeProviderId: "wasm-nmt",
          },
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            ollama: {
              ...summary.settings.translationProvider.providerConfigs.ollama,
              enabled: false,
            },
            lmstudio: {
              ...summary.settings.translationProvider.providerConfigs.lmstudio,
              enabled: false,
            },
            "wasm-nmt": {
              ...summary.settings.translationProvider.providerConfigs["wasm-nmt"],
              enabled: true,
            },
          },
        },
      },
      providers: summary.providers.map((provider: any) =>
        provider.id === "ollama" || provider.id === "lmstudio"
          ? {
              ...provider,
              state: "disabled",
              isEnabled: false,
            }
          : provider,
      ),
      runtime: {
        ...summary.runtime,
        currentLanguagePair: {
          source: "en",
          target: "zh-CN",
        },
      },
      lmstudio: {
        baseUrl: "http://localhost:1234/v1",
        reachable: true,
        modelOptions: ["qwen2.5-7b-instruct"],
        selectedModel: "qwen2.5-7b-instruct",
        detectedModel: "qwen2.5-7b-instruct",
        message: "Detected LM Studio service.",
      },
    });

    const ollamaCard = model.providerWorkspace.cards.find((card) => card.providerId === "ollama");
    const lmstudioCard = model.providerWorkspace.cards.find(
      (card) => card.providerId === "lmstudio",
    );
    const ollamaConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "ollama",
    );
    const lmstudioConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "lmstudio",
    );
    const lmstudioModelField = model.providerWorkspace.configItems
      .find((item) => item.providerId === "lmstudio")
      ?.translationProvider?.configFields.find((field) => field.key === "model");

    expect(ollamaCard).toEqual(
      expect.objectContaining({
        isActiveTranslationProvider: false,
        connected: true,
        connectLabel: "Connected",
      }),
    );
    expect(ollamaConfig?.connect.kind).toBe("local-server");
    expect(lmstudioCard).toEqual(
      expect.objectContaining({
        isActiveTranslationProvider: false,
        connected: true,
        connectLabel: "Connected",
      }),
    );
    expect(lmstudioConfig?.connect.kind).toBe("local-server");
    expect(lmstudioModelField).toEqual(
      expect.objectContaining({
        control: "select",
        selectOptions: [{ value: "qwen2.5-7b-instruct", label: "qwen2.5-7b-instruct" }],
      }),
    );
  });

  it("marks WebLLM connected after a manual Connect status probe without marking the model loaded", () => {
    const model = buildSettingsPageModel({
      ...summary,
      runtime: {
        ...summary.runtime,
        webllmRuntimeState: {
          state: "download-required",
          model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
          supported: true,
          host: "offscreen",
          hostSessionId: "test-host",
          hostCheckedAt: "2026-05-29T00:00:00.000Z",
          transport: "none",
          updatedAt: "2026-05-29T00:00:00.000Z",
        },
      },
    });

    const webllmCard = model.providerWorkspace.cards.find((card) => card.providerId === "webllm");
    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );

    expect(webllmCard).toEqual(
      expect.objectContaining({
        isActiveTranslationProvider: false,
        connected: true,
        connectLabel: "Connected",
      }),
    );
    expect(webllmConfig?.connect).toEqual(
      expect.objectContaining({
        kind: "runtime",
        hasCredential: true,
      }),
    );
    expect(webllmConfig?.translationProvider?.webllmModelLoad).toEqual(
      expect.objectContaining({
        action: "initialize",
        ready: false,
        status: "download-required",
      }),
    );
  });

  it("keeps an initialized WebLLM runtime connected when another provider is selected", () => {
    const model = buildSettingsPageModel({
      ...summary,
      runtime: {
        ...summary.runtime,
        webllmRuntimeState: {
          state: "ready",
          model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
          supported: true,
          host: "offscreen",
          hostSessionId: "test-host",
          hostCheckedAt: "2026-05-29T00:00:00.000Z",
          initializedAt: "2026-05-29T00:00:00.000Z",
          transport: "official-engine",
          updatedAt: "2026-05-29T00:00:00.000Z",
        },
      },
    });

    const webllmCard = model.providerWorkspace.cards.find((card) => card.providerId === "webllm");
    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );

    expect(webllmCard).toEqual(
      expect.objectContaining({
        isActiveTranslationProvider: false,
        connected: true,
        connectLabel: "Connected",
      }),
    );
    expect(webllmConfig?.connect).toEqual(
      expect.objectContaining({
        kind: "runtime",
        hasCredential: true,
      }),
    );
  });

  it("uses WASM runtime state, not fallback selection, for the WASM NMT connection state", () => {
    const selectedWithoutRuntimeConnection = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        translationProvider: {
          ...summary.settings.translationProvider,
          selection: {
            activeProviderId: "wasm-nmt",
          },
          providerConfigs: {
            ...summary.settings.translationProvider.providerConfigs,
            ollama: {
              ...summary.settings.translationProvider.providerConfigs.ollama,
              enabled: false,
            },
            "wasm-nmt": {
              ...summary.settings.translationProvider.providerConfigs["wasm-nmt"],
              enabled: true,
            },
          },
        },
      },
      providers: summary.providers.map((provider: any) =>
        provider.id === "wasm-nmt"
          ? {
              ...provider,
              state: "download-required",
              isEnabled: true,
            }
          : provider,
      ),
      runtime: {
        ...summary.runtime,
        currentLanguagePair: {
          source: "en",
          target: "zh-CN",
        },
        wasmNmtRuntimeState: null,
      },
    });
    const selectedWasmCard = selectedWithoutRuntimeConnection.providerWorkspace.cards.find(
      (card) => card.providerId === "wasm-nmt",
    );

    const connectedWhileUnselected = buildSettingsPageModel({
      ...summary,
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
          loadedLanguagePairs: [],
          registryUrl: "https://example.com/index.json",
          updatedAt: "2026-05-29T00:00:00.000Z",
        },
      },
    });
    const connectedWasmCard = connectedWhileUnselected.providerWorkspace.cards.find(
      (card) => card.providerId === "wasm-nmt",
    );

    expect(selectedWasmCard).toEqual(
      expect.objectContaining({
        isActiveTranslationProvider: true,
        connected: false,
      }),
    );
    expect(connectedWasmCard).toEqual(
      expect.objectContaining({
        isActiveTranslationProvider: false,
        connected: true,
      }),
    );
  });

  it("derives Basic privacy controls from the selected translation engine posture", () => {
    const model = buildSettingsPageModel({
      ...summary,
      settings: {
        ...summary.settings,
        autoFallback: false,
        translationProvider: {
          ...summary.settings.translationProvider,
          selection: {
            activeProviderId: "deepl",
          },
        },
      },
      activeProviderDefinition: {
        id: "deepl",
        name: "DeepL",
        role: "Curated remote fallback",
        description: "Remote translation service",
        providerClass: "Remote Service",
        badges: ["remote"],
      },
      providers: [
        ...summary.providers,
        {
          id: "wasm-nmt",
          kind: "provider",
          name: "Offline translation",
          role: "Offline baseline",
          description: "Local runtime",
          providerClass: "Offline Engine",
          state: "ready",
          supported: true,
          isRemote: false,
          badges: ["offline"],
          transport: "local-runtime",
          detail: "Ready",
        },
        {
          id: "deepl",
          kind: "provider",
          name: "DeepL",
          role: "Curated remote fallback",
          description: "Remote translation service",
          providerClass: "Remote Service",
          state: "ready",
          supported: true,
          isRemote: true,
          badges: ["remote"],
          transport: "http-api",
          detail: "Ready",
        },
      ],
    });

    expect(model.basic.privacy.preferLocalTranslation).toBe(false);
    expect(model.basic.privacy.askBeforeUsingRemoteProviders).toBe(true);
    expect(model.basic.privacy.localTranslationEngineId).toBe("ollama");
    expect(model.basic.privacy.remoteTranslationEngineId).toBe("deepl");
    expect(model.basic.privacy.selectedTranslationEngineLabel).toBe("DeepL");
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
          translationProvider: {
            ...summary.settings.translationProvider,
            selection: {
              activeProviderId: "webllm",
            },
          },
        },
        activeProviderDefinition: {
          id: "webllm",
          name: "WebLLM",
          role: "Browser runtime fallback",
          description: "Browser model",
          providerClass: "Browser Runtime",
          badges: ["browser"],
        },
        activeProviderConfigFields: [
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

    expect(model.fallback.activeProviderConfigFields[0]).toEqual(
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
        translationProvider: {
          ...summary.settings.translationProvider,
          selection: {
            activeProviderId: "webllm",
          },
        },
      },
      activeProviderDefinition: {
        id: "webllm",
        name: "WebLLM",
        role: "Browser runtime fallback",
        description: "Browser model",
        providerClass: "Browser Runtime",
        badges: ["browser"],
      },
      activeProviderConfigFields: [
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
        translationProvider: {
          ...summary.settings.translationProvider,
          selection: {
            activeProviderId: "webllm",
          },
        },
      },
      activeProviderDefinition: {
        id: "webllm",
        name: "WebLLM",
        role: "Browser runtime fallback",
        description: "Browser model",
        providerClass: "Browser Runtime",
        badges: ["browser"],
      },
      activeProviderConfigFields: [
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
        translationProvider: {
          ...summary.settings.translationProvider,
          selection: {
            activeProviderId: "wasm-nmt",
          },
        },
      },
      activeProviderDefinition: {
        id: "wasm-nmt",
        name: "WASM NMT",
        role: "Offline baseline fallback",
        description: "Offline translation",
        providerClass: "Offline Engine",
        badges: ["offline"],
      },
      activeProviderConfigFields: [],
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
        translationProvider: {
          ...summary.settings.translationProvider,
          selection: {
            activeProviderId: "wasm-nmt",
          },
        },
      },
      activeProviderDefinition: {
        id: "wasm-nmt",
        name: "WASM NMT",
        role: "Offline baseline fallback",
        description: "Offline translation",
        providerClass: "Offline Engine",
        badges: ["offline"],
      },
      activeProviderConfigFields: [],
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
