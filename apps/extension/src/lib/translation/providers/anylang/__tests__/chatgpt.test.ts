import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  dispatchAiTranslate: vi.fn(),
  dispatchAiTranslateBatch: vi.fn(),
}));

vi.mock("~/lib/ai/dispatcher", () => ({
  dispatchAiTranslate: mocks.dispatchAiTranslate,
  dispatchAiTranslateBatch: mocks.dispatchAiTranslateBatch,
}));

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
