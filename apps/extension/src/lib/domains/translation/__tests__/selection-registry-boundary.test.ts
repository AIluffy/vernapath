import { describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  listBuiltinExecutionProviderDefinitions: vi.fn(() => {
    throw new Error("selection defaults must not read execution provider definitions directly");
  }),
  translationProviderDefinitions: [
    {
      id: "ollama",
      defaultConfig: {
        enabled: true,
        transport: "http-api",
      },
    },
    {
      id: "wasm-nmt",
      defaultConfig: {
        enabled: true,
        transport: "local-runtime",
      },
    },
  ],
}));

vi.mock("~/lib/support/execution-providers/definitions", () => ({
  listBuiltinExecutionProviderDefinitions: mocks.listBuiltinExecutionProviderDefinitions,
}));

vi.mock("~/lib/domains/translation/provider-definitions", () => ({
  getTranslationProviderDefinition: (providerId: string) =>
    mocks.translationProviderDefinitions.find((definition) => definition.id === providerId),
  listBuiltinTranslationProviderDefinitions: () => mocks.translationProviderDefinitions,
}));

import { createDefaultFallbackTranslationSettings } from "../selection";

describe("fallback selection registry boundary", () => {
  it("builds default fallback settings without initializing execution providers", () => {
    const settings = createDefaultFallbackTranslationSettings();

    expect(settings.selection.selectedProviderId).toBe("wasm-nmt");
    expect(settings.providerConfigs["wasm-nmt"]).toEqual(
      expect.objectContaining({
        enabled: true,
        transport: "local-runtime",
      }),
    );
    expect(settings.providerConfigs.ollama?.enabled).toBe(false);
    expect(mocks.listBuiltinExecutionProviderDefinitions).not.toHaveBeenCalled();
  });
});
