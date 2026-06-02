import { describe, expect, it, vi } from "vite-plus/test";

import {
  getTranslationProviderDefinition,
  getTranslationProviderPresentation,
  listBuiltinTranslationProviderDefinitions,
} from "../provider-definitions";
import { listBuiltinExecutionProviderDefinitions } from "~/lib/support/execution-providers/definitions";

describe("translation provider definitions", () => {
  it("groups local model providers under Local LLM", () => {
    const localProviderIds = ["ollama", "webllm", "lmstudio"];

    expect(
      localProviderIds.map(
        (providerId) =>
          getTranslationProviderPresentation(getTranslationProviderDefinition(providerId))?.groupId,
      ),
    ).toEqual(["local-llm", "local-llm", "local-llm"]);
  });

  it("keeps gateway and curated translation services in separate remote groups", () => {
    expect(
      getTranslationProviderPresentation(getTranslationProviderDefinition("gateway"))?.groupId,
    ).toBe("remote-llm");
    expect(
      getTranslationProviderPresentation(getTranslationProviderDefinition("deepl"))?.groupId,
    ).toBe("remote-api");
  });

  it("does not expose a mock provider definition", () => {
    expect(getTranslationProviderDefinition("mock")).toBeUndefined();
  });

  it("projects translation definitions from execution provider definitions", () => {
    expect(listBuiltinTranslationProviderDefinitions().map((definition) => definition.id)).toEqual(
      listBuiltinExecutionProviderDefinitions()
        .filter((definition) => definition.executionCapabilities.includes("translate-text"))
        .map((definition) => definition.id),
    );
  });

  it("keeps provider config schema through the projection", () => {
    expect(
      getTranslationProviderDefinition("gateway")?.configSchema?.map((field) => field.key),
    ).toEqual(["transport", "baseUrl", "model"]);
    expect(
      getTranslationProviderDefinition("wasm-nmt")?.configSchema?.map((field) => field.key),
    ).toEqual(["transport", "loadPolicy", "registryUrl"]);
  });

  it("filters generate-only execution definitions out of the legacy translation list", async () => {
    vi.resetModules();
    vi.doMock("~/lib/support/execution-providers/definitions", async () => {
      const actual = await vi.importActual<
        typeof import("~/lib/support/execution-providers/definitions")
      >("~/lib/support/execution-providers/definitions");
      const generateOnlyDefinition = {
        ...actual.getExecutionProviderDefinition("gateway")!,
        id: "generate-only",
        executionCapabilities: ["generate-text"] as const,
      };

      return {
        ...actual,
        listBuiltinExecutionProviderDefinitions: () => [
          ...actual.listBuiltinExecutionProviderDefinitions(),
          generateOnlyDefinition,
        ],
      };
    });

    try {
      const { listBuiltinTranslationProviderDefinitions } = await import("../provider-definitions");

      expect(
        listBuiltinTranslationProviderDefinitions().map((definition) => definition.id),
      ).not.toContain("generate-only");
    } finally {
      vi.doUnmock("~/lib/support/execution-providers/definitions");
      vi.resetModules();
    }
  });
});
