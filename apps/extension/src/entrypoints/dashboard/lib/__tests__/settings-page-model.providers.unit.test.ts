import "~/test/mocks/dashboard-settings-summary";

import { describe, expect, it } from "vite-plus/test";
import { createDashboardSettingsSummary } from "~/test/factories/dashboard-settings";

import { buildSettingsPageModel } from "../settings-page-model";

describe("settings page model providers", () => {
  const summary = createDashboardSettingsSummary();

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

  it("builds a provider-centric workspace without showing Hosted LLM routing as a provider row", () => {
    const model = buildSettingsPageModel({
      ...summary,
      ai: {
        ...summary.ai,
        providers: [
          {
            id: "gateway",
            label: "Hosted LLM routing",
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
});
