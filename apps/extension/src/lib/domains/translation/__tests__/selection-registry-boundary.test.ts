import { describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getRegisteredExecutionProviders: vi.fn(() => {
    throw new Error("selection defaults must not initialize execution providers");
  }),
}));

vi.mock("~/lib/support/execution-providers/registry", () => ({
  getRegisteredExecutionProviders: mocks.getRegisteredExecutionProviders,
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
    expect(mocks.getRegisteredExecutionProviders).not.toHaveBeenCalled();
  });
});
