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
  disallowedWebLlmProviderStatus: vi.fn(),
}));

vi.mock("~/lib/domains/translation/provider-definitions", () => ({
  listBuiltinTranslationProviderDefinitions: () => [],
}));

vi.mock("~/lib/platform/storage/settings", () => ({
  getProviderSettingsEntry: () => ({}),
  getSettings: async () => ({}),
  setPreferredWebllmModel: async () => {},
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
    getStatus: mocks.disallowedWebLlmProviderStatus,
  },
}));

import { BUILTIN_EXECUTION_PROVIDERS } from "../catalog";

function getBuiltinProvider(providerId: string) {
  const provider = BUILTIN_EXECUTION_PROVIDERS.find(({ id }) => id === providerId);
  if (!provider) {
    throw new Error(`Missing builtin execution provider ${providerId}.`);
  }

  return provider;
}

describe("execution provider catalog", () => {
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

  it("uses the lightweight WebLLM runtime bridge for provider status", async () => {
    const provider = getBuiltinProvider("webllm");

    const status = await provider.getStatus({
      model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    });

    expect(mocks.getWebLlmProviderState).toHaveBeenCalledWith("Qwen2.5-1.5B-Instruct-q4f16_1-MLC");
    expect(mocks.disallowedWebLlmProviderStatus).not.toHaveBeenCalled();
    expect(status).toMatchObject({
      id: "webllm",
      kind: "browser-runtime",
      state: "ready",
      available: true,
      modelId: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    });
  });
});
