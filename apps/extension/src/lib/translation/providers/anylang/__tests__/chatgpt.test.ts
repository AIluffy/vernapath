import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  dispatchAiTranslate: vi.fn(),
  dispatchAiTranslateBatch: vi.fn(),
}));

vi.mock("~/lib/ai/dispatcher", () => ({
  dispatchAiTranslate: mocks.dispatchAiTranslate,
  dispatchAiTranslateBatch: mocks.dispatchAiTranslateBatch,
}));

vi.mock("../base", () => {
  return {
    TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED: "defaultEnabled",
    TRANSLATION_PROVIDER_CAPABILITY_EXPERIMENTAL: "experimental",
    TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL: "requiresConfiguredBaseUrl",
    TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT: "requiresExplicitEnablement",
    createAnylangTranslationProvider: (input: {
      id: string;
      label: string;
      description: string;
      transport: string;
      createTranslator: (context?: { baseUrl?: string; model?: string; transport?: string }) => {
        translate: (
          text: string,
          sourceLanguage: string,
          targetLanguage: string,
        ) => Promise<string>;
        translateBatch: (
          texts: string[],
          sourceLanguage: string,
          targetLanguage: string,
        ) => Promise<string[]>;
      };
      getStatusDetail?: (context?: { baseUrl?: string; model?: string }) => string;
      supportsPair?: (
        sourceLanguage: string | undefined,
        targetLanguage: string,
      ) => { supported: boolean; reason: string };
    }) => ({
      id: input.id,
      meta: {
        id: input.id,
        label: input.label,
        description: input.description,
        transport: input.transport,
      },
      async translate(
        request: { sourceLanguage?: string; targetLanguage: string; text: string },
        context?: { baseUrl?: string; model?: string; transport?: string },
      ) {
        const translator = input.createTranslator(context);
        return translator.translate(
          request.text,
          request.sourceLanguage ?? "auto",
          request.targetLanguage,
        );
      },
      async translateBatch(
        request: { sourceLanguage?: string; targetLanguage: string; texts: string[] },
        context?: { baseUrl?: string; model?: string; transport?: string },
      ) {
        const translator = input.createTranslator(context);
        return translator.translateBatch(
          request.texts,
          request.sourceLanguage ?? "auto",
          request.targetLanguage,
        );
      },
      supportsPair: input.supportsPair,
      getStatusDetail: input.getStatusDetail,
    }),
  };
});

import { chatgptTranslationProvider } from "../chatgpt";

describe("chatgptTranslationProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the configured gateway baseUrl requirement when creating a translator", async () => {
    await expect(
      chatgptTranslationProvider.translate(
        {
          sourceLanguage: "en",
          targetLanguage: "fr",
          text: "hello",
        },
        {
          model: "gpt-4o-mini",
          transport: "http-api",
        },
      ),
    ).rejects.toThrow("ChatGPT requires a configured gateway base URL.");

    expect(mocks.dispatchAiTranslate).not.toHaveBeenCalled();
    expect(mocks.dispatchAiTranslateBatch).not.toHaveBeenCalled();
  });

  it("forwards pinned provider context unchanged for single translation", async () => {
    mocks.dispatchAiTranslate.mockResolvedValue({
      text: "bonjour",
      providerId: "gateway",
      model: "gpt-4o-mini",
      execution: {
        providerId: "gateway",
        transport: "http-api",
        host: "background",
        model: "gpt-4o-mini",
        baseUrl: "https://chatgpt-gateway.example/v1/",
      },
    });

    await expect(
      chatgptTranslationProvider.translate(
        {
          sourceLanguage: "en",
          targetLanguage: "fr",
          text: "hello",
        },
        {
          baseUrl: "https://chatgpt-gateway.example/v1/",
          model: "gpt-4o-mini",
          transport: "http-api",
        },
      ),
    ).resolves.toBe("bonjour");

    expect(mocks.dispatchAiTranslate).toHaveBeenCalledWith({
      providerId: "gateway",
      sourceLang: "en",
      targetLang: "fr",
      text: "hello",
      baseUrl: "https://chatgpt-gateway.example/v1/",
      model: "gpt-4o-mini",
      transport: "http-api",
    });
  });

  it("forwards pinned provider context unchanged for batch translation and preserves result order", async () => {
    mocks.dispatchAiTranslateBatch.mockResolvedValue({
      providerId: "gateway",
      model: "gpt-4o-mini",
      texts: ["erste", "zweite"],
      execution: {
        providerId: "gateway",
        transport: "http-api",
        host: "background",
        model: "gpt-4o-mini",
        baseUrl: "https://chatgpt-gateway.example/v1/",
      },
    });

    await expect(
      chatgptTranslationProvider.translateBatch!(
        {
          sourceLanguage: "en",
          targetLanguage: "de",
          texts: ["one", "two"],
        },
        {
          baseUrl: "https://chatgpt-gateway.example/v1/",
          model: "gpt-4o-mini",
          transport: "http-api",
        },
      ),
    ).resolves.toEqual(["erste", "zweite"]);

    expect(mocks.dispatchAiTranslateBatch).toHaveBeenCalledWith({
      providerId: "gateway",
      sourceLang: "en",
      targetLang: "de",
      texts: ["one", "two"],
      baseUrl: "https://chatgpt-gateway.example/v1/",
      model: "gpt-4o-mini",
      transport: "http-api",
    });
  });
});
