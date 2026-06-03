import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => {
  const providers: Record<string, any> = {};
  const providerSettings: Record<string, any> = {};
  const definitions: Record<string, any> = {};

  return {
    providers,
    providerSettings,
    definitions,
    getTranslationSettings: vi.fn(async () => ({})),
    runOffscreenTask: vi.fn(),
    sendExtensionProtocolMessage: vi.fn(),
    getProviderSettingsEntry: vi.fn((_settings: unknown, providerId: string) => {
      return providerSettings[providerId] ?? {};
    }),
    getExecutionProviderDefinition: vi.fn((providerId: string) => {
      return definitions[providerId];
    }),
    getExecutionProviderById: vi.fn((providerId: string) => {
      return providers[providerId] ?? null;
    }),
    hasExecutionCapability: vi.fn(
      (provider: { executionCapabilities: string[] }, capability: string) =>
        provider.executionCapabilities.includes(capability),
    ),
    reset() {
      vi.clearAllMocks();
      for (const key of Object.keys(providers)) {
        delete providers[key];
      }
      for (const key of Object.keys(providerSettings)) {
        delete providerSettings[key];
      }
      for (const key of Object.keys(definitions)) {
        delete definitions[key];
      }
      mocks.getTranslationSettings.mockResolvedValue({});
    },
  };
});

vi.mock("~/lib/platform/browser/offscreen", () => ({
  runOffscreenTask: mocks.runOffscreenTask,
}));

vi.mock("~/lib/platform/messaging/core", () => ({
  sendExtensionProtocolMessage: mocks.sendExtensionProtocolMessage,
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getTranslationSettings: mocks.getTranslationSettings,
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
}));

vi.mock("../definitions", () => ({
  getExecutionProviderDefinition: mocks.getExecutionProviderDefinition,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

vi.mock("../registry", () => ({
  getExecutionProviderById: mocks.getExecutionProviderById,
  hasExecutionCapability: mocks.hasExecutionCapability,
}));

import {
  dispatchExecutionProviderTask,
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "../dispatcher";

function createProvider(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "provider",
    meta: {
      id: "provider",
      label: "Provider",
      description: "Provider description.",
      transport: "http-api",
    },
    executionCapabilities: [] as string[],
    getStatus: vi.fn(async () => ({
      id: "provider",
      kind: "local-server",
      label: "Provider",
      description: "Provider description.",
      transport: "http-api",
      state: "ready",
      available: true,
      detail: "Ready.",
      checkedAt: "2026-04-20T00:00:00.000Z",
    })),
    translate: vi.fn(async ({ text }: { text: string }) => text),
    translateBatch: vi.fn(async ({ texts }: { texts: string[] }) => texts),
    ...overrides,
  };
}

describe("execution dispatcher", () => {
  beforeEach(() => {
    mocks.reset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("routes background translate requests through the background message bridge", async () => {
    const provider = createProvider({
      id: "ollama",
      meta: {
        id: "ollama",
        label: "Ollama",
        description: "Local server provider.",
        transport: "http-api",
      },
      executionCapabilities: ["translate-text"],
    });
    mocks.providers.ollama = provider;
    mocks.providerSettings.ollama = {
      transport: "http-api",
      baseUrl: "http://127.0.0.1:11434",
      model: "llama3.2:3b",
      enabled: true,
    };
    mocks.definitions.ollama = {
      defaultExecutionHost: "background",
    };
    mocks.sendExtensionProtocolMessage.mockResolvedValue({
      ok: true,
      data: {
        task: "execution.translate",
        providerId: "ollama",
        result: {
          texts: ["你好"],
          providerId: "ollama",
          transport: "http-api",
          executionHost: "background",
          executionMode: "single",
          baseUrl: "http://127.0.0.1:11434",
          model: "llama3.2:3b",
        },
      },
    });

    const result = await dispatchExecutionTranslate({
      providerId: "ollama",
      sourceLanguage: "en",
      targetLanguage: "zh",
      text: "hello",
    });

    expect(provider.translate).not.toHaveBeenCalled();
    expect(mocks.sendExtensionProtocolMessage).toHaveBeenCalledWith({
      type: "offscreen.task",
      payload: {
        task: "execution.translate",
        providerId: "ollama",
        sourceLanguage: "en",
        targetLanguage: "zh",
        text: "hello",
        providerContext: {
          transport: "http-api",
          baseUrl: "http://127.0.0.1:11434",
          model: "llama3.2:3b",
          enabled: true,
          loadPolicy: undefined,
          apiKeyRef: undefined,
          region: undefined,
          registryUrl: undefined,
        },
      },
    });
    expect(result.executionHost).toBe("background");
  });

  it("routes background provider lifecycle tasks through the background message bridge", async () => {
    mocks.providers.ollama = createProvider({
      id: "ollama",
      executionCapabilities: ["translate-text"],
    });
    mocks.providerSettings.ollama = {
      transport: "http-api",
      baseUrl: "http://127.0.0.1:11434",
      model: "llama3.2:3b",
      enabled: true,
    };
    mocks.definitions.ollama = {
      defaultExecutionHost: "background",
    };
    mocks.sendExtensionProtocolMessage.mockResolvedValue({
      ok: true,
      data: {
        task: "execution.provider-task",
        providerId: "ollama",
        status: {
          id: "ollama",
          kind: "local-server",
          label: "Ollama",
          description: "Local server provider.",
          transport: "http-api",
          state: "ready",
          available: true,
          detail: "Ready.",
          checkedAt: "2026-04-20T00:00:00.000Z",
        },
      },
    });

    const result = await dispatchExecutionProviderTask("provider.get-status", "ollama");

    expect(mocks.sendExtensionProtocolMessage).toHaveBeenCalledWith({
      type: "offscreen.task",
      payload: {
        task: "execution.provider-task",
        providerId: "ollama",
        providerTask: "provider.get-status",
        providerContext: {
          transport: "http-api",
          baseUrl: "http://127.0.0.1:11434",
          model: "llama3.2:3b",
          enabled: true,
          loadPolicy: undefined,
          apiKeyRef: undefined,
          region: undefined,
          registryUrl: undefined,
        },
      },
    });
    expect(result.executionHost).toBe("background");
  });

  it("executes background-hosted providers locally when already in background", async () => {
    const provider = createProvider({
      id: "ollama",
      executionCapabilities: ["translate-text"],
      translate: vi.fn(async () => "你好"),
    });
    mocks.providers.ollama = provider;
    mocks.providerSettings.ollama = {
      transport: "http-api",
      baseUrl: "http://127.0.0.1:11434",
      model: "llama3.2:3b",
      enabled: true,
    };
    mocks.definitions.ollama = {
      defaultExecutionHost: "background",
    };

    const result = await dispatchExecutionTranslate(
      {
        providerId: "ollama",
        sourceLanguage: "en",
        targetLanguage: "zh",
        text: "hello",
      },
      {
        currentHost: "background",
      },
    );

    expect(provider.translate).toHaveBeenCalledWith(
      {
        sourceLanguage: "en",
        targetLanguage: "zh",
        text: "hello",
      },
      {
        transport: "http-api",
        baseUrl: "http://127.0.0.1:11434",
        model: "llama3.2:3b",
        enabled: true,
        currentHost: "background",
        loadPolicy: undefined,
        apiKeyRef: undefined,
        region: undefined,
        registryUrl: undefined,
      },
    );
    expect(mocks.sendExtensionProtocolMessage).not.toHaveBeenCalled();
    expect(result.texts).toEqual(["你好"]);
  });

  it("routes background batch translation requests through the background message bridge", async () => {
    mocks.providers.gateway = createProvider({
      id: "gateway",
      executionCapabilities: ["translate-batch"],
    });
    mocks.providerSettings.gateway = {
      transport: "http-api",
      baseUrl: "https://gateway.example.test/v1",
      model: "openai/gpt-4.1-mini",
      enabled: true,
    };
    mocks.definitions.gateway = {
      defaultExecutionHost: "background",
    };
    mocks.sendExtensionProtocolMessage.mockResolvedValue({
      ok: true,
      data: {
        task: "execution.translate-batch",
        providerId: "gateway",
        result: {
          texts: ["你好", "世界"],
          providerId: "gateway",
          transport: "http-api",
          executionHost: "background",
          executionMode: "provider-batch",
          baseUrl: "https://gateway.example.test/v1",
          model: "openai/gpt-4.1-mini",
        },
      },
    });

    const result = await dispatchExecutionTranslateBatch({
      providerId: "gateway",
      sourceLanguage: "en",
      targetLanguage: "zh",
      texts: ["hello", "world"],
    });

    expect(mocks.sendExtensionProtocolMessage).toHaveBeenCalledWith({
      type: "offscreen.task",
      payload: {
        task: "execution.translate-batch",
        providerId: "gateway",
        sourceLanguage: "en",
        targetLanguage: "zh",
        texts: ["hello", "world"],
        providerContext: {
          transport: "http-api",
          baseUrl: "https://gateway.example.test/v1",
          model: "openai/gpt-4.1-mini",
          enabled: true,
          loadPolicy: undefined,
          apiKeyRef: undefined,
          region: undefined,
          registryUrl: undefined,
        },
      },
    });
    expect(result.executionHost).toBe("background");
  });

  it("routes offscreen-hosted single translation from content through the background bridge", async () => {
    mocks.providers["wasm-nmt"] = createProvider({
      id: "wasm-nmt",
      meta: {
        id: "wasm-nmt",
        label: "WASM NMT",
        description: "Offline provider.",
        transport: "local-runtime",
      },
      executionCapabilities: ["translate-text"],
    });
    mocks.providerSettings["wasm-nmt"] = {
      transport: "local-runtime",
      registryUrl: "https://cdn.example.test/registry.json",
      enabled: true,
    };
    mocks.definitions["wasm-nmt"] = {
      defaultExecutionHost: "offscreen",
    };
    mocks.sendExtensionProtocolMessage.mockResolvedValue({
      ok: true,
      data: {
        task: "execution.translate",
        providerId: "wasm-nmt",
        result: {
          texts: ["你好"],
          providerId: "wasm-nmt",
          transport: "local-runtime",
          executionHost: "offscreen",
          executionMode: "single",
          registryUrl: "https://cdn.example.test/registry.json",
        },
      },
    });

    const result = await dispatchExecutionTranslate({
      providerId: "wasm-nmt",
      sourceLanguage: "en",
      targetLanguage: "zh-CN",
      text: "hello",
    });

    expect(mocks.sendExtensionProtocolMessage).toHaveBeenCalledWith({
      type: "offscreen.task",
      payload: {
        task: "execution.translate",
        providerId: "wasm-nmt",
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
        text: "hello",
        providerContext: {
          transport: "local-runtime",
          enabled: true,
          registryUrl: "https://cdn.example.test/registry.json",
          baseUrl: undefined,
          model: undefined,
          loadPolicy: undefined,
          apiKeyRef: undefined,
          region: undefined,
        },
      },
    });
    expect(mocks.runOffscreenTask).not.toHaveBeenCalled();
    expect(result.executionHost).toBe("offscreen");
  });

  it("keeps offscreen-hosted batch translation on the offscreen bridge when already in background", async () => {
    mocks.providers["wasm-nmt"] = createProvider({
      id: "wasm-nmt",
      meta: {
        id: "wasm-nmt",
        label: "WASM NMT",
        description: "Offline provider.",
        transport: "local-runtime",
      },
      executionCapabilities: ["translate-batch"],
    });
    mocks.providerSettings["wasm-nmt"] = {
      transport: "local-runtime",
      registryUrl: "https://cdn.example.test/registry.json",
      enabled: true,
    };
    mocks.definitions["wasm-nmt"] = {
      defaultExecutionHost: "offscreen",
    };
    mocks.runOffscreenTask.mockResolvedValue({
      task: "execution.translate-batch",
      providerId: "wasm-nmt",
      result: {
        texts: ["bonjour", "monde"],
        providerId: "wasm-nmt",
        transport: "local-runtime",
        executionHost: "offscreen",
        executionMode: "provider-batch",
        registryUrl: "https://cdn.example.test/registry.json",
      },
    });

    const result = await dispatchExecutionTranslateBatch(
      {
        providerId: "wasm-nmt",
        sourceLanguage: "en",
        targetLanguage: "fr",
        texts: ["hello", "world"],
      },
      {
        currentHost: "background",
      },
    );

    expect(mocks.runOffscreenTask).toHaveBeenCalledWith({
      task: "execution.translate-batch",
      providerId: "wasm-nmt",
      sourceLanguage: "en",
      targetLanguage: "fr",
      texts: ["hello", "world"],
      providerContext: {
        transport: "local-runtime",
        enabled: true,
        registryUrl: "https://cdn.example.test/registry.json",
        baseUrl: undefined,
        model: undefined,
        loadPolicy: undefined,
        apiKeyRef: undefined,
        region: undefined,
        currentHost: "background",
      },
    });
    expect(mocks.sendExtensionProtocolMessage).not.toHaveBeenCalled();
    expect(result.executionHost).toBe("offscreen");
  });
});
