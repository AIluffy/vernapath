import "~/test/mocks/dashboard-settings-summary";

import { describe, expect, it } from "vite-plus/test";
import { createDashboardSettingsSummary } from "~/test/factories/dashboard-settings";

import { buildSettingsPageModel } from "../settings-page-model";

describe("settings page model runtime", () => {
  const summary = createDashboardSettingsSummary();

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
});
