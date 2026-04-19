import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  recordDuration: vi.fn(),
  setCachedTranslationResults: vi.fn(),
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  recordDuration: mocks.recordDuration,
}));

vi.mock("~/lib/domains/translation/cache", () => ({
  setCachedTranslationResults: mocks.setCachedTranslationResults,
}));

import { assembleTranslationResult } from "../assemble-translation-result";

describe("assembleTranslationResult", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.setCachedTranslationResults.mockResolvedValue([]);
  });

  it("flushes pending cache writes in one batched storage operation", async () => {
    const routePlan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        maxCacheEntries: 25,
      },
    };

    const executionResult = {
      selectedCandidate: {
        providerId: "gateway",
        providerContext: {
          transport: "http-api",
        },
        providerVariant: "http-api|model=test",
      },
      cacheHits: 0,
      cacheMisses: 2,
      attemptedProviders: [],
      selectionReason: "Gateway is ready.",
      fallbackTriggered: false,
      pendingCacheWrites: [
        {
          originalText: "Hello",
          translatedText: "bonjour",
          providerId: "gateway",
          providerVariant: "http-api|model=test",
        },
        {
          originalText: "World",
          translatedText: "monde",
          providerId: "gateway",
          providerVariant: "http-api|model=test",
        },
      ],
    };

    const result = await assembleTranslationResult(
      routePlan as never,
      executionResult as never,
      {
        translatedNodes: 2,
        mutations: [],
      },
      {
        persistent: true,
        translationStartedAt: 1000,
        cacheContext: {
          url: "https://example.test/docs/page",
          enabled: true,
          maxEntries: 25,
        },
      },
    );

    expect(mocks.setCachedTranslationResults).toHaveBeenCalledWith(
      [
        {
          url: "https://example.test/docs/page",
          text: "Hello",
          targetLanguage: "fr",
          providerId: "gateway",
          providerVariant: "http-api|model=test",
          translatedText: "bonjour",
        },
        {
          url: "https://example.test/docs/page",
          text: "World",
          targetLanguage: "fr",
          providerId: "gateway",
          providerVariant: "http-api|model=test",
          translatedText: "monde",
        },
      ],
      25,
    );
    expect(result.status).toBe("success");
  });
});
