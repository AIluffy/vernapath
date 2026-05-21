import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("~/lib/domains/translation/provider-definitions", () => ({
  listBuiltinTranslationProviderDefinitions: () => [],
}));

vi.mock("~/lib/platform/storage/settings", () => ({
  getProviderSettingsEntry: () => ({}),
  getSettings: async () => ({}),
  setPreferredWebllmModel: async () => {},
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
});
