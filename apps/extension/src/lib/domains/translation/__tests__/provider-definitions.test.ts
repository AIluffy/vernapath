import { describe, expect, it } from "vite-plus/test";

import {
  getTranslationProviderDefinition,
  getTranslationProviderPresentation,
} from "../provider-definitions";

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

  it("falls back to Developer for mock providers", () => {
    expect(
      getTranslationProviderPresentation(getTranslationProviderDefinition("mock"))?.groupId,
    ).toBe("developer");
  });
});
