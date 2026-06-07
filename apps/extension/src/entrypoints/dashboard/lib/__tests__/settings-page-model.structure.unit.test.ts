import "~/test/mocks/dashboard-settings-summary";

import { describe, expect, it } from "vite-plus/test";
import { createDashboardSettingsSummary } from "~/test/factories/dashboard-settings";

import { createDashboardTranslator } from "../dashboard-i18n";
import { buildSettingsPageModel } from "../settings-page-model";

describe("settings page model structure", () => {
  const summary = createDashboardSettingsSummary();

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
      "providerOperations",
      "cacheRuntime",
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
    expect(Object.keys(model.providerOperations)).toEqual([
      "nativeFirst",
      "systemProviders",
      "managedProviders",
      "activeTranslationProvider",
      "activeProviderDefinition",
      "ai",
      "ollama",
      "customProviders",
    ]);
    expect(Object.keys(model.cacheRuntime)).toEqual([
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
    expect(model.providerOperations.customProviders.mygateway.baseUrl).toBe(
      "https://example.com/v1",
    );
    expect(model.cacheRuntime.startupMode).toBe("auto");
    expect(model.cacheRuntime.startupBehaviorOptions).toEqual([
      expect.objectContaining({ value: "lite", label: "Minimal" }),
      expect.objectContaining({ value: "auto", label: "Adaptive" }),
      expect.objectContaining({ value: "enhanced", label: "Eager" }),
    ]);
    expect(model.cacheRuntime.recipeCacheTtlHours).toBe(168);
    expect(model.webllm.modelOptions[0].lowResource).toBe(true);
    expect(model.webllm.state.state).toBe("download-required");
    expect(model.webllm.enabled).toBe(true);
    expect(model.webllm.cachedModels).toContain("SmolLM2-360M-Instruct-q4f16_1-MLC");
  });

  it("defaults supported WebLLM setup to the browser embedded Gemini Nano model", () => {
    const model = buildSettingsPageModel(
      createDashboardSettingsSummary({
        settings: {
          translationProvider: {
            providerConfigs: {
              webllm: {
                model: undefined,
              },
            },
          },
        },
        runtime: {
          webllmRuntimeState: {
            state: "ready",
            model: "gemini-nano",
            supported: true,
            host: "offscreen",
            transport: "external",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        },
      }),
    );
    const webllmConfig = model.providerWorkspace.configItems.find(
      (item) => item.providerId === "webllm",
    );
    const webllmCard = model.providerWorkspace.cards.find((card) => card.providerId === "webllm");

    expect(model.webllm.model).toBe("gemini-nano");
    expect(model.webllm.state).toEqual(
      expect.objectContaining({
        state: "ready",
        model: "gemini-nano",
        supported: true,
        host: "offscreen",
        transport: "external",
      }),
    );
    expect(webllmConfig?.webllmConnection?.selectedModel).toBe("gemini-nano");
    expect(webllmConfig?.webllmConnection?.models[0]).toEqual(
      expect.objectContaining({
        value: "gemini-nano",
        selected: true,
        browserEmbedded: true,
        cached: true,
      }),
    );
    expect(webllmCard).toEqual(
      expect.objectContaining({
        connected: true,
        connectLabel: "Connected",
      }),
    );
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

  it("classifies provider operations and cache runtime data", () => {
    const model = buildSettingsPageModel(summary);

    expect(model.providerOperations.systemProviders).toHaveLength(1);
    expect(model.providerOperations.managedProviders.map((provider) => provider.id)).toContain(
      "lmstudio",
    );
    expect(model.cacheRuntime.wasmNmtProviderEnabled).toBe(true);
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
});
