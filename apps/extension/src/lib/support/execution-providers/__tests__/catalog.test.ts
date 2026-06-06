import { describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getWebLlmProviderState: vi.fn(async () => ({
    id: "webllm",
    status: "ready",
    available: true,
    message: "WebLLM is ready.",
    modelId: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    updatedAt: 1_776_705_600_000,
  })),
  getWebLlmProviderStatus: vi.fn(async () => ({
    id: "webllm",
    status: "ready",
    available: true,
    message: "WebLLM is ready.",
    modelId: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    updatedAt: 1_776_705_600_000,
  })),
}));

vi.mock("~/lib/domains/settings/store", () => ({
  getProviderSettingsEntry: () => ({}),
  getSettings: async () => ({}),
  setProviderModel: async () => {},
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getProviderSettingsEntry: () => ({}),
  getTranslationSettings: async () => ({
    fallbackTranslation: {
      providerConfigs: {},
      selection: {
        selectedProviderId: "webllm",
      },
    },
  }),
  setProviderModel: async () => {},
}));

vi.mock("~/lib/domains/ai/runtime/webllm-runtime", () => ({
  ensureWebLlmInitialized: vi.fn(),
  generateWithWebLlmRuntime: vi.fn(),
  getWebLlmProviderState: mocks.getWebLlmProviderState,
  translateWithWebLlmRuntime: vi.fn(),
  warmupWebLlmRuntime: vi.fn(),
}));

vi.mock("~/lib/domains/ai/providers/webllm", () => ({
  webLlmAiProvider: {
    getStatus: mocks.getWebLlmProviderStatus,
  },
}));

import { BUILTIN_EXECUTION_PROVIDERS } from "../catalog";
import {
  getExecutionProviderDefinition,
  listBuiltinExecutionProviderDefinitions,
} from "../definitions";

function getBuiltinProvider(providerId: string) {
  const provider = BUILTIN_EXECUTION_PROVIDERS.find(({ id }) => id === providerId);
  if (!provider) {
    throw new Error(`Missing builtin execution provider ${providerId}.`);
  }

  return provider;
}

describe("execution provider catalog", () => {
  it("registers one builtin provider for every builtin execution definition", () => {
    const providerIds = BUILTIN_EXECUTION_PROVIDERS.map((provider) => provider.id);
    const definitionIds = listBuiltinExecutionProviderDefinitions().map(
      (definition) => definition.id,
    );

    expect(providerIds).toEqual(definitionIds);
  });

  it("keeps canonical metadata on key builtin definitions", () => {
    expect(getExecutionProviderDefinition("ollama")).toMatchObject({
      kind: "local-server",
      defaultExecutionHost: "background",
      executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
      meta: {
        label: "Ollama",
      },
    });
    expect(getExecutionProviderDefinition("webllm")).toMatchObject({
      kind: "browser-runtime",
      defaultExecutionHost: "offscreen",
      executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
    });
    expect(getExecutionProviderDefinition("wasm-nmt")).toMatchObject({
      kind: "wasm-runtime",
      defaultExecutionHost: "offscreen",
      executionCapabilities: ["translate-text", "translate-batch"],
    });
    expect(getExecutionProviderDefinition("lmstudio")).toMatchObject({
      kind: "local-server",
      defaultExecutionHost: "background",
      capabilities: {
        requiresConfiguredModel: true,
      },
    });
    expect(getExecutionProviderDefinition("gateway")).toMatchObject({
      kind: "remote-service",
      defaultExecutionHost: "background",
      executionCapabilities: [
        "translate-text",
        "translate-batch",
        "generate-text",
        "structured-detect",
      ],
    });
  });

  it("does not expose batch translation for local model and WebLLM providers", () => {
    for (const providerId of ["ollama", "lmstudio", "webllm"]) {
      const provider = getBuiltinProvider(providerId);

      expect(provider.executionCapabilities).not.toContain("translate-batch");
      expect(Reflect.get(provider, "translateBatch")).toBeUndefined();
    }
  });

  it("keeps batch translation available for the remote AI gateway", () => {
    const provider = getBuiltinProvider("gateway");

    expect(provider.executionCapabilities).toContain("translate-batch");
    expect(Reflect.get(provider, "translateBatch")).toEqual(expect.any(Function));
  });

  it("lazy-loads the WebLLM provider bridge for provider status", async () => {
    const provider = getBuiltinProvider("webllm");

    const status = await provider.getStatus({
      model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    });

    expect(mocks.getWebLlmProviderStatus).toHaveBeenCalledWith({
      model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
      baseUrl: undefined,
      contextWindow: undefined,
      transport: undefined,
      currentHost: undefined,
    });
    expect(mocks.getWebLlmProviderState).not.toHaveBeenCalled();
    expect(status).toMatchObject({
      id: "webllm",
      kind: "browser-runtime",
      state: "ready",
      available: true,
      modelId: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    });
  });

  it("rejects mismatched translation provider and execution definition bindings", async () => {
    vi.resetModules();
    vi.doMock("../definitions", async () => {
      const actual = await vi.importActual<typeof import("../definitions")>("../definitions");

      return {
        ...actual,
        getExecutionProviderDefinition(providerId: string) {
          if (providerId === "deepl") {
            return actual.getExecutionProviderDefinition("microsoft-translator");
          }

          return actual.getExecutionProviderDefinition(providerId);
        },
      };
    });

    try {
      await expect(import("../catalog")).rejects.toThrow(
        "Execution provider definition microsoft-translator cannot be bound to translation provider deepl.",
      );
    } finally {
      vi.doUnmock("../definitions");
      vi.resetModules();
    }
  });
});
