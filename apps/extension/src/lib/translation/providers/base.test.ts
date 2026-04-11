import { describe, expect, it, vi } from "vite-plus/test";
import type { TranslationProvider } from "../../../../../../packages/translation-runtime/src/index.js";

vi.mock("~/lib/ai/dispatcher", () => ({
  dispatchAiProviderTask: async () => ({
    state: {
      id: "ollama",
      status: "ready",
      available: true,
      updatedAt: Date.now(),
    },
  }),
  dispatchAiTranslate: async () => ({ text: "translated" }),
  dispatchAiTranslateBatch: async () => ({ texts: ["translated"] }),
}));

vi.mock("~/lib/runtime/feature-flags", () => ({
  MOCK_TRANSLATION_ENABLED: false,
}));

vi.mock("~/lib/translation/providers/anylang/base", () => ({
  isAnylangProviderMeta: (meta: { id: string }) => meta.id === "chatgpt" || meta.id === "libretranslate",
  resolveAnylangTransport: (meta: { transport: string }) => meta.transport,
}));

function createMockProvider(
  id: string,
  transport: "http-api" | "local-runtime",
): TranslationProvider {
  return {
    id,
    meta: {
      id,
      label: id,
      description: `${id} provider`,
      transport,
    },
    getStatus: () => ({
      id,
      label: id,
      description: `${id} provider`,
      transport,
      state: "ready",
      available: true,
      detail: "ready",
      checkedAt: new Date().toISOString(),
    }),
    translate: async () => "translated",
  };
}

vi.mock("~/lib/translation/providers/anylang/chatgpt", () => ({
  chatgptTranslationProvider: createMockProvider("chatgpt", "http-api"),
}));

vi.mock("~/lib/translation/providers/anylang/libretranslate", () => ({
  libretranslateTranslationProvider: createMockProvider("libretranslate", "http-api"),
}));

vi.mock("~/lib/translation/providers/wasm-nmt", () => ({
  wasmNmtTranslationProvider: createMockProvider("wasm-nmt", "local-runtime"),
}));

import {
  getTranslationProviderById,
  getTranslationProviderVariant,
  isManagedAiTranslationProviderId,
  listRegisteredTranslationProviderIds,
} from "./base";

describe("managed translation provider registry", () => {
  it("registers gateway and lmstudio with setup metadata and local-first ordering", () => {
    const gateway = getTranslationProviderById("gateway");
    const lmstudio = getTranslationProviderById("lmstudio");
    const providerIds = listRegisteredTranslationProviderIds();

    expect(gateway?.kind).toBe("remote-service");
    expect(gateway?.meta.setupRequirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: expect.stringMatching(/base url/i),
        }),
        expect.objectContaining({
          label: expect.stringMatching(/model/i),
        }),
      ]),
    );

    expect(lmstudio?.kind).toBe("local-server");
    expect(lmstudio?.meta.setupRequirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: expect.stringMatching(/endpoint/i),
        }),
        expect.objectContaining({
          label: expect.stringMatching(/model/i),
        }),
      ]),
    );

    expect(providerIds.indexOf("webllm")).toBeLessThan(providerIds.indexOf("lmstudio"));
    expect(providerIds.indexOf("lmstudio")).toBeLessThan(providerIds.indexOf("gateway"));
  });

  it("treats gateway and lmstudio as managed providers with base and model cache variants", () => {
    expect(isManagedAiTranslationProviderId("gateway")).toBe(true);
    expect(isManagedAiTranslationProviderId("lmstudio")).toBe(true);

    expect(
      getTranslationProviderVariant("gateway", {
        transport: "http-api",
        baseUrl: "https://gateway.example.com/v1/",
        model: "openai/gpt-4.1-mini",
      }),
    ).toBe("http-api|base=https://gateway.example.com/v1|model=openai/gpt-4.1-mini");

    expect(
      getTranslationProviderVariant("lmstudio", {
        transport: "http-api",
        baseUrl: "http://localhost:1234/v1/",
        model: "qwen2.5-7b-instruct",
      }),
    ).toBe("http-api|base=http://localhost:1234/v1|model=qwen2.5-7b-instruct");
  });
});
