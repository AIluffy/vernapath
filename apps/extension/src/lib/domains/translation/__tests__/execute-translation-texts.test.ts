import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  dispatchExecutionTranslate: vi.fn(),
  dispatchExecutionTranslateBatch: vi.fn(),
  getCachedTranslationResults: vi.fn(),
  getTranslationProviderById: vi.fn(),
}));

vi.mock("~/lib/domains/translation/cache", () => ({
  getCachedTranslationResults: mocks.getCachedTranslationResults,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}));

vi.mock("~/utils", () => ({
  normalizeWhitespace: (value: string) => value.trim().replace(/\s+/g, " "),
}));

vi.mock("~/lib/domains/translation/providers/registry", () => ({
  getTranslationProviderById: mocks.getTranslationProviderById,
}));

vi.mock("~/lib/support/execution-providers/dispatcher", () => ({
  dispatchExecutionTranslate: mocks.dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch: mocks.dispatchExecutionTranslateBatch,
}));

import { executeTranslationTexts } from "../execute-translation-texts";

describe("executeTranslationTexts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCachedTranslationResults.mockImplementation(async (inputs: unknown[]) =>
      inputs.map(() => ({
        hit: false,
        entry: null,
      })),
    );
    mocks.getTranslationProviderById.mockImplementation((providerId: string) => ({
      id: providerId,
      translateBatch: undefined,
    }));
    mocks.dispatchExecutionTranslate.mockResolvedValue({
      texts: ["bonjour"],
      executionHost: "background",
      executionMode: "single",
    });
  });

  it("uses provider batch execution once when the selected provider supports translateBatch", async () => {
    mocks.getTranslationProviderById.mockImplementation((providerId: string) => ({
      id: providerId,
      translateBatch: vi.fn(),
    }));
    mocks.dispatchExecutionTranslateBatch.mockResolvedValue({
      texts: ["bonjour", "monde"],
      executionHost: "background",
      executionMode: "provider-batch",
    });

    const plan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
      },
      primary: {
        providerId: "gateway",
        providerContext: {
          transport: "http-api",
          model: "openai/gpt-4.1-mini",
        },
        providerVariant: "http-api|model=openai/gpt-4.1-mini",
        selectionReason: "Selected AI Gateway as the configured provider.",
        attempts: [
          {
            providerId: "gateway",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "AI Gateway is ready.",
          },
        ],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };

    const result = await executeTranslationTexts(plan as never, ["Hello", "World"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });

    expect(mocks.dispatchExecutionTranslateBatch).toHaveBeenCalledTimes(1);
    expect(mocks.getCachedTranslationResults).toHaveBeenCalledTimes(1);
    expect(mocks.getCachedTranslationResults).toHaveBeenCalledWith([
      {
        url: "https://example.test/page",
        text: "Hello",
        targetLanguage: "fr",
        providerId: "gateway",
        providerVariant: "http-api|model=openai/gpt-4.1-mini",
      },
      {
        url: "https://example.test/page",
        text: "World",
        targetLanguage: "fr",
        providerId: "gateway",
        providerVariant: "http-api|model=openai/gpt-4.1-mini",
      },
    ]);
    expect(mocks.dispatchExecutionTranslateBatch).toHaveBeenCalledWith(
      {
        providerId: "gateway",
        sourceLanguage: "en",
        targetLanguage: "fr",
        texts: ["Hello", "World"],
      },
      {
        transport: "http-api",
        model: "openai/gpt-4.1-mini",
      },
    );
    expect(mocks.dispatchExecutionTranslate).not.toHaveBeenCalled();
    expect(result.translations).toEqual(
      new Map([
        ["Hello", "bonjour"],
        ["World", "monde"],
      ]),
    );
    expect(result.executionMode).toBe("provider-batch");
    expect(result.performance).toEqual(
      expect.objectContaining({
        requestedTextCount: 2,
        uniqueTextCount: 2,
        providerTextCount: 2,
        batchCount: 1,
        providerCallCount: 1,
        cacheHits: 0,
        cacheMisses: 2,
        providerDurationMs: expect.any(Number),
        cacheLookupDurationMs: expect.any(Number),
      }),
    );
  });

  it("executes only the primary candidate even when fallbacks are present", async () => {
    const plan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
      },
      primary: {
        providerId: "ollama",
        providerContext: {
          transport: "http-api",
        },
        providerVariant: "http-api",
        selectionReason: "Selected Ollama as the configured provider.",
        attempts: [
          {
            providerId: "ollama",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "Ollama is ready.",
          },
        ],
      },
      fallbacks: [
        {
          providerId: "wasm-nmt",
          providerContext: {
            transport: "local-runtime",
          },
          providerVariant: "local-runtime",
          selectionReason: "WASM NMT is not part of the selected-provider route.",
          attempts: [],
        },
      ],
      fallbackPolicy: {},
    };

    const result = await executeTranslationTexts(plan as never, ["Hello"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });

    expect(mocks.dispatchExecutionTranslate).toHaveBeenCalledTimes(1);
    expect(mocks.dispatchExecutionTranslate).toHaveBeenCalledWith(
      {
        providerId: "ollama",
        sourceLanguage: "en",
        targetLanguage: "fr",
        text: "Hello",
      },
      {
        transport: "http-api",
      },
    );
    expect(mocks.dispatchExecutionTranslateBatch).not.toHaveBeenCalled();
    expect(result.selectedCandidate.providerId).toBe("ollama");
    expect(result.fallbackTriggered).toBe(false);
  });

  it("uses the provider context source language when the request source is auto", async () => {
    const plan = {
      request: {
        sourceLanguage: "auto",
        targetLanguage: "et",
      },
      settings: {
        cacheEnabled: false,
        translationCacheEnabled: false,
        maxCacheEntries: 25,
      },
      primary: {
        providerId: "tartu-nlp",
        providerContext: {
          transport: "browser-direct",
          sourceLanguage: "en",
        },
        providerVariant: "browser-direct",
        selectionReason: "Selected TartuNLP as the configured provider.",
        attempts: [
          {
            providerId: "tartu-nlp",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "TartuNLP is ready.",
          },
        ],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };

    await executeTranslationTexts(plan as never, ["Hello"], {
      url: "https://example.test/page",
      enabled: false,
      maxEntries: 25,
    });

    expect(mocks.dispatchExecutionTranslate).toHaveBeenCalledWith(
      {
        providerId: "tartu-nlp",
        sourceLanguage: "en",
        targetLanguage: "et",
        text: "Hello",
      },
      {
        transport: "browser-direct",
        sourceLanguage: "en",
      },
    );
  });

  it("keeps serial provider execution when the selected provider does not support translateBatch", async () => {
    mocks.dispatchExecutionTranslate
      .mockResolvedValueOnce({
        texts: ["bonjour"],
        executionHost: "background",
        executionMode: "single",
      })
      .mockResolvedValueOnce({
        texts: ["monde"],
        executionHost: "background",
        executionMode: "single",
      });

    const plan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
      },
      primary: {
        providerId: "lmstudio",
        providerContext: {
          transport: "http-api",
          model: "qwen2.5-7b-instruct",
        },
        providerVariant: "http-api|model=qwen2.5-7b-instruct",
        selectionReason: "Selected LM Studio as the configured provider.",
        attempts: [
          {
            providerId: "lmstudio",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "LM Studio is ready.",
          },
        ],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };

    const result = await executeTranslationTexts(plan as never, ["Hello", "World"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });

    expect(mocks.dispatchExecutionTranslateBatch).not.toHaveBeenCalled();
    expect(mocks.dispatchExecutionTranslate).toHaveBeenCalledTimes(2);
    expect(mocks.dispatchExecutionTranslate).toHaveBeenNthCalledWith(
      1,
      {
        providerId: "lmstudio",
        sourceLanguage: "en",
        targetLanguage: "fr",
        text: "Hello",
      },
      {
        transport: "http-api",
        model: "qwen2.5-7b-instruct",
      },
    );
    expect(mocks.dispatchExecutionTranslate).toHaveBeenNthCalledWith(
      2,
      {
        providerId: "lmstudio",
        sourceLanguage: "en",
        targetLanguage: "fr",
        text: "World",
      },
      {
        transport: "http-api",
        model: "qwen2.5-7b-instruct",
      },
    );
    expect(result.translations).toEqual(
      new Map([
        ["Hello", "bonjour"],
        ["World", "monde"],
      ]),
    );
    expect(result.executionMode).toBe("single");
    expect(result.performance).toEqual(
      expect.objectContaining({
        requestedTextCount: 2,
        uniqueTextCount: 2,
        providerTextCount: 2,
        batchCount: 1,
        providerCallCount: 2,
        cacheHits: 0,
        cacheMisses: 2,
        providerDurationMs: expect.any(Number),
      }),
    );
  });

  it("translates only cache misses after a batched cache lookup", async () => {
    mocks.getTranslationProviderById.mockImplementation((providerId: string) => ({
      id: providerId,
      translateBatch: vi.fn(),
    }));
    mocks.getCachedTranslationResults.mockResolvedValue([
      {
        hit: true,
        entry: {
          key: "cached-hello",
          scope: "https://example.test/page",
          sourceTextHash: "hello",
          targetLanguage: "fr",
          providerId: "gateway",
          providerVariant: "http-api|model=openai/gpt-4.1-mini",
          translatedText: "bonjour",
          createdAt: "2026-05-21T00:00:00.000Z",
          expiresAt: Date.now() + 60_000,
        },
      },
      {
        hit: false,
        entry: null,
      },
      {
        hit: false,
        entry: null,
      },
    ]);
    mocks.dispatchExecutionTranslateBatch.mockResolvedValue({
      texts: ["monde", "encore"],
      executionHost: "background",
      executionMode: "provider-batch",
    });

    const plan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
      },
      primary: {
        providerId: "gateway",
        providerContext: {
          transport: "http-api",
          model: "openai/gpt-4.1-mini",
        },
        providerVariant: "http-api|model=openai/gpt-4.1-mini",
        selectionReason: "Selected AI Gateway as the configured provider.",
        attempts: [
          {
            providerId: "gateway",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "AI Gateway is ready.",
          },
        ],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };

    const result = await executeTranslationTexts(plan as never, ["Hello", "World", "Again"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });

    expect(mocks.getCachedTranslationResults).toHaveBeenCalledTimes(1);
    expect(mocks.dispatchExecutionTranslateBatch).toHaveBeenCalledTimes(1);
    expect(mocks.dispatchExecutionTranslateBatch).toHaveBeenCalledWith(
      {
        providerId: "gateway",
        sourceLanguage: "en",
        targetLanguage: "fr",
        texts: ["World", "Again"],
      },
      {
        transport: "http-api",
        model: "openai/gpt-4.1-mini",
      },
    );
    expect(result.cacheHits).toBe(1);
    expect(result.cacheMisses).toBe(2);
    expect(result.translations).toEqual(
      new Map([
        ["Hello", "bonjour"],
        ["World", "monde"],
        ["Again", "encore"],
      ]),
    );
    expect(result.pendingCacheWrites).toEqual([
      {
        originalText: "World",
        translatedText: "monde",
        providerId: "gateway",
        providerVariant: "http-api|model=openai/gpt-4.1-mini",
      },
      {
        originalText: "Again",
        translatedText: "encore",
        providerId: "gateway",
        providerVariant: "http-api|model=openai/gpt-4.1-mini",
      },
    ]);
    expect(result.performance).toEqual(
      expect.objectContaining({
        requestedTextCount: 3,
        uniqueTextCount: 3,
        providerTextCount: 2,
        batchCount: 1,
        providerCallCount: 1,
        cacheHits: 1,
        cacheMisses: 2,
        providerDurationMs: expect.any(Number),
      }),
    );
  });

  it("records zero provider work when every text is served from cache", async () => {
    mocks.getTranslationProviderById.mockImplementation((providerId: string) => ({
      id: providerId,
      translateBatch: vi.fn(),
    }));
    mocks.getCachedTranslationResults.mockResolvedValue([
      {
        hit: true,
        entry: {
          key: "cached-hello",
          scope: "https://example.test/page",
          sourceTextHash: "hello",
          targetLanguage: "fr",
          providerId: "gateway",
          providerVariant: "http-api|model=openai/gpt-4.1-mini",
          translatedText: "bonjour",
          createdAt: "2026-05-21T00:00:00.000Z",
          expiresAt: Date.now() + 60_000,
        },
      },
      {
        hit: true,
        entry: {
          key: "cached-world",
          scope: "https://example.test/page",
          sourceTextHash: "world",
          targetLanguage: "fr",
          providerId: "gateway",
          providerVariant: "http-api|model=openai/gpt-4.1-mini",
          translatedText: "monde",
          createdAt: "2026-05-21T00:00:00.000Z",
          expiresAt: Date.now() + 60_000,
        },
      },
    ]);

    const plan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
      },
      primary: {
        providerId: "gateway",
        providerContext: {
          transport: "http-api",
          model: "openai/gpt-4.1-mini",
        },
        providerVariant: "http-api|model=openai/gpt-4.1-mini",
        selectionReason: "Selected AI Gateway as the configured provider.",
        attempts: [],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };

    const result = await executeTranslationTexts(plan as never, ["Hello", "World"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });

    expect(mocks.dispatchExecutionTranslateBatch).not.toHaveBeenCalled();
    expect(mocks.dispatchExecutionTranslate).not.toHaveBeenCalled();
    expect(result.translations).toEqual(
      new Map([
        ["Hello", "bonjour"],
        ["World", "monde"],
      ]),
    );
    expect(result.performance).toEqual(
      expect.objectContaining({
        requestedTextCount: 2,
        uniqueTextCount: 2,
        providerTextCount: 0,
        batchCount: 1,
        providerCallCount: 0,
        cacheHits: 2,
        cacheMisses: 0,
        providerDurationMs: 0,
      }),
    );
  });

  it("returns a failed result when the selected provider becomes unreachable during execution", async () => {
    mocks.dispatchExecutionTranslate.mockRejectedValue(
      new Error("No reachable LM Studio server detected at http://localhost:1234/v1."),
    );

    const plan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
      },
      primary: {
        providerId: "lmstudio",
        providerContext: {
          transport: "http-api",
          baseUrl: "http://localhost:1234/v1",
          model: "qwen2.5-7b-instruct",
        },
        providerVariant: "http-api|base=http://localhost:1234/v1",
        selectionReason:
          "Selected LM Studio because it is the configured fallback provider. Strict selected-provider routing does not inspect any other provider.",
        attempts: [
          {
            providerId: "lmstudio",
            transport: "http-api",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "LM Studio is the selected fallback provider and is ready for this request.",
          },
        ],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };

    const result = await executeTranslationTexts(plan as never, ["Apply"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });

    expect(result.translations.size).toBe(0);
    expect(result.cacheMisses).toBe(1);
    expect(result.fallbackTriggered).toBe(false);
    expect(result.primaryFailureReason).toBe(
      "No reachable LM Studio server detected at http://localhost:1234/v1.",
    );
    expect(result.performance).toEqual(
      expect.objectContaining({
        requestedTextCount: 1,
        uniqueTextCount: 1,
        providerTextCount: 1,
        batchCount: 1,
        providerCallCount: 1,
        cacheHits: 0,
        cacheMisses: 1,
        providerDurationMs: expect.any(Number),
      }),
    );
    expect(result.attemptedProviders).toEqual([
      expect.objectContaining({
        providerId: "lmstudio",
        reasonCode: "failed",
        stage: "fallback",
        reason: expect.stringContaining("Provider execution failed"),
      }),
    ]);
  });
});
