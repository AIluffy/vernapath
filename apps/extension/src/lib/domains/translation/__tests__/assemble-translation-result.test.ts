import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  recordDuration: vi.fn(),
  recordTranslationPerformanceSample: vi.fn(),
  setCachedTranslationResults: vi.fn(),
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  recordDuration: mocks.recordDuration,
  recordTranslationPerformanceSample: mocks.recordTranslationPerformanceSample,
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
        performanceTracingEnabled: true,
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
      executionHost: "background",
      executionMode: "provider-batch",
      performance: {
        requestedTextCount: 2,
        uniqueTextCount: 2,
        providerTextCount: 2,
        batchCount: 1,
        providerCallCount: 1,
        cacheHits: 0,
        cacheMisses: 2,
        providerDurationMs: 40,
        cacheLookupDurationMs: 6,
      },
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
        performance: {
          routePlanningDurationMs: 5,
          domTranslationDurationMs: 90,
          totalDurationMs: 120,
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
    expect(mocks.recordTranslationPerformanceSample).toHaveBeenCalledWith(
      expect.objectContaining({
        siteHost: "example.test",
        status: "success",
        targetLanguage: "fr",
        providerId: "gateway",
        providerVariant: "http-api|model=test",
        transport: "http-api",
        executionHost: "background",
        executionMode: "provider-batch",
        translatedNodes: 2,
        requestedTextCount: 2,
        uniqueTextCount: 2,
        providerTextCount: 2,
        batchCount: 1,
        providerCallCount: 1,
        cacheHits: 0,
        cacheMisses: 2,
        totalDurationMs: 120,
        routePlanningDurationMs: 5,
        domTranslationDurationMs: 90,
        providerDurationMs: 40,
        cacheLookupDurationMs: 6,
        cacheWriteDurationMs: expect.any(Number),
      }),
    );
    expect(result.status).toBe("success");
  });

  it("does not record detailed translation performance when tracing is disabled", async () => {
    const routePlan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        maxCacheEntries: 25,
        performanceTracingEnabled: false,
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
      cacheHits: 1,
      cacheMisses: 0,
      attemptedProviders: [],
      selectionReason: "Gateway is ready.",
      fallbackTriggered: false,
      pendingCacheWrites: [],
      performance: {
        requestedTextCount: 1,
        uniqueTextCount: 1,
        providerTextCount: 0,
        batchCount: 1,
        providerCallCount: 0,
        cacheHits: 1,
        cacheMisses: 0,
        providerDurationMs: 0,
        cacheLookupDurationMs: 3,
      },
    };

    await assembleTranslationResult(
      routePlan as never,
      executionResult as never,
      {
        translatedNodes: 1,
        mutations: [],
      },
      {
        translationStartedAt: 1000,
        cacheContext: {
          url: "https://example.test/docs/page",
          enabled: true,
          maxEntries: 25,
        },
        performance: {
          routePlanningDurationMs: 5,
          domTranslationDurationMs: 30,
          totalDurationMs: 42,
        },
      },
    );

    expect(mocks.recordDuration).toHaveBeenCalled();
    expect(mocks.recordTranslationPerformanceSample).not.toHaveBeenCalled();
  });
});
