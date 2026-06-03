import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  planTranslationRoute: vi.fn(),
  executeTranslationTexts: vi.fn(),
  applyDomTranslations: vi.fn(),
  assembleTranslationResult: vi.fn(),
  recordTranslationPerformanceSample: vi.fn(),
}));

vi.mock("../plan-translation-route", () => ({
  planTranslationRoute: mocks.planTranslationRoute,
}));

vi.mock("../execute-translation-texts", () => ({
  executeTranslationTexts: mocks.executeTranslationTexts,
}));

vi.mock("../apply-dom-translations", () => ({
  applyDomTranslations: mocks.applyDomTranslations,
}));

vi.mock("../assemble-translation-result", () => ({
  assembleTranslationResult: mocks.assembleTranslationResult,
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  recordTranslationPerformanceSample: mocks.recordTranslationPerformanceSample,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}));

import { runTranslationPipeline } from "../pipeline";

describe("runTranslationPipeline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("window", {
      location: {
        href: "https://example.test/page",
      },
    });
    vi.stubGlobal("performance", {
      now: vi.fn(() => 1000),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("runs the selected-provider pipeline with a single primary candidate", async () => {
    const onProgress = vi.fn();
    const routePlan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
        performanceTracingEnabled: true,
      },
      primary: {
        providerId: "ollama",
        providerContext: {
          transport: "http-api",
          baseUrl: "http://127.0.0.1:11434",
        },
        providerVariant: "http-api|base=http://127.0.0.1:11434",
        selectionReason:
          "Selected Ollama because it is the configured fallback provider. Strict selected-provider routing does not inspect any other provider.",
        attempts: [],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };
    const executionResult = {
      selectedCandidate: routePlan.primary,
      translations: new Map([["Hello", "bonjour"]]),
      cacheHits: 0,
      cacheMisses: 1,
      attemptedProviders: [],
      selectionReason: routePlan.primary.selectionReason,
      fallbackTriggered: false,
      pendingCacheWrites: [],
    };
    const domResult = {
      translatedNodes: 1,
      mutations: [
        {
          originalText: "Hello",
          translatedText: "bonjour",
        },
      ],
    };
    const assembledResult = {
      status: "success" as const,
      provider: "ollama" as const,
      sourceLanguage: "en",
      targetLanguage: "fr",
      translatedNodes: 1,
      mutations: domResult.mutations,
    };

    mocks.planTranslationRoute.mockResolvedValue(routePlan);
    mocks.executeTranslationTexts.mockResolvedValue(executionResult);
    mocks.applyDomTranslations.mockImplementation(async (_root, resolver) => {
      const translations = await resolver(["Hello"]);
      expect(translations.get("Hello")).toBe("bonjour");
      return domResult;
    });
    mocks.assembleTranslationResult.mockResolvedValue(assembledResult);

    const result = await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        body: {
          tagName: "BODY",
        },
        documentElement: {
          tagName: "HTML",
        },
      } as unknown as Document,
      {
        onProgress,
      },
    );

    expect(mocks.executeTranslationTexts).toHaveBeenCalledWith(routePlan, ["Hello"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });
    expect(mocks.applyDomTranslations).toHaveBeenCalledWith(
      { tagName: "BODY" },
      expect.any(Function),
      expect.objectContaining({
        onProgress,
      }),
    );
    expect(mocks.assembleTranslationResult).toHaveBeenCalledWith(
      routePlan,
      executionResult,
      domResult,
      expect.objectContaining({
        performance: expect.objectContaining({
          routePlanningDurationMs: expect.any(Number),
          domTranslationDurationMs: expect.any(Number),
          totalDurationMs: expect.any(Number),
        }),
      }),
    );
    expect(result).toEqual(assembledResult);
  });

  it("aggregates execution metadata across multi-batch DOM translation", async () => {
    const routePlan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
        performanceTracingEnabled: true,
      },
      primary: {
        providerId: "ollama",
        providerContext: {
          transport: "http-api",
          baseUrl: "http://127.0.0.1:11434",
        },
        providerVariant: "http-api|base=http://127.0.0.1:11434",
        selectionReason: "Selected Ollama.",
        attempts: [
          {
            providerId: "ollama",
            transport: "http-api",
            state: "ready",
            available: true,
            pairSupported: true,
            reason: "Ollama is ready.",
          },
        ],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };
    const firstExecutionResult = {
      selectedCandidate: routePlan.primary,
      translations: new Map([["First", "Premier"]]),
      cacheHits: 1,
      cacheMisses: 0,
      attemptedProviders: [
        {
          providerId: "ollama",
          state: "ready",
          available: true,
          pairSupported: true,
          reason: "First batch selected Ollama.",
        },
      ],
      selectionReason: "First batch selected Ollama.",
      fallbackTriggered: false,
      executionHost: "content" as const,
      executionMode: "provider-batch" as const,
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
        cacheLookupDurationMs: 4,
      },
    };
    const secondExecutionResult = {
      selectedCandidate: routePlan.primary,
      translations: new Map([["Second", "Deuxieme"]]),
      cacheHits: 0,
      cacheMisses: 1,
      attemptedProviders: [
        {
          providerId: "ollama",
          state: "ready",
          available: true,
          pairSupported: true,
          reason: "Second batch selected Ollama.",
        },
      ],
      selectionReason: "Second batch selected Ollama.",
      fallbackTriggered: false,
      executionHost: "background" as const,
      executionMode: "single" as const,
      pendingCacheWrites: [
        {
          originalText: "Second",
          translatedText: "Deuxieme",
          providerId: "ollama",
          providerVariant: "http-api|base=http://127.0.0.1:11434",
        },
      ],
      performance: {
        requestedTextCount: 1,
        uniqueTextCount: 1,
        providerTextCount: 1,
        batchCount: 1,
        providerCallCount: 1,
        cacheHits: 0,
        cacheMisses: 1,
        providerDurationMs: 25,
        cacheLookupDurationMs: 5,
      },
    };
    const domResult = {
      translatedNodes: 2,
      mutations: [
        {
          originalText: "First",
          translatedText: "Premier",
        },
        {
          originalText: "Second",
          translatedText: "Deuxieme",
        },
      ],
    };
    const assembledResult = {
      status: "success" as const,
      provider: "ollama" as const,
      sourceLanguage: "en",
      targetLanguage: "fr",
      translatedNodes: 2,
      mutations: domResult.mutations,
    };

    mocks.planTranslationRoute.mockResolvedValue(routePlan);
    mocks.executeTranslationTexts
      .mockResolvedValueOnce(firstExecutionResult)
      .mockResolvedValueOnce(secondExecutionResult);
    mocks.applyDomTranslations.mockImplementation(async (_root, resolver, options) => {
      expect(options).not.toHaveProperty("maxNodes");
      expect(await resolver(["First"])).toEqual(new Map([["First", "Premier"]]));
      expect(await resolver(["Second"])).toEqual(new Map([["Second", "Deuxieme"]]));
      return domResult;
    });
    mocks.assembleTranslationResult.mockResolvedValue(assembledResult);

    const result = await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        body: {
          tagName: "BODY",
        },
        documentElement: {
          tagName: "HTML",
        },
      } as unknown as Document,
    );

    expect(mocks.executeTranslationTexts).toHaveBeenCalledTimes(2);
    expect(mocks.assembleTranslationResult).toHaveBeenCalledWith(
      routePlan,
      expect.objectContaining({
        translations: new Map([
          ["First", "Premier"],
          ["Second", "Deuxieme"],
        ]),
        cacheHits: 1,
        cacheMisses: 1,
        attemptedProviders: [
          ...firstExecutionResult.attemptedProviders,
          ...secondExecutionResult.attemptedProviders,
        ],
        executionHost: "background",
        executionMode: "single",
        pendingCacheWrites: secondExecutionResult.pendingCacheWrites,
        performance: expect.objectContaining({
          requestedTextCount: 2,
          uniqueTextCount: 2,
          providerTextCount: 1,
          batchCount: 2,
          providerCallCount: 1,
          cacheHits: 1,
          cacheMisses: 1,
          providerDurationMs: 25,
          cacheLookupDurationMs: 9,
        }),
      }),
      domResult,
      expect.objectContaining({
        performance: expect.objectContaining({
          domTranslationDurationMs: expect.any(Number),
          totalDurationMs: expect.any(Number),
        }),
      }),
    );
    expect(result).toEqual(assembledResult);
  });

  it("stops provider execution across later DOM batches after the selected provider fails", async () => {
    const routePlan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
        performanceTracingEnabled: true,
      },
      primary: {
        providerId: "google-translate-free",
        providerContext: {
          transport: "browser-direct",
        },
        providerVariant: "browser-direct",
        selectionReason: "Selected Google Translate Free.",
        attempts: [
          {
            providerId: "google-translate-free",
            transport: "browser-direct",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "failed",
            reason: "Provider execution failed.",
          },
        ],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };
    const failureReason =
      "Google Translate Free stopped because the public endpoint failed or returned a block page.";
    const failedExecutionResult = {
      selectedCandidate: routePlan.primary,
      translations: new Map<string, string>(),
      cacheHits: 0,
      cacheMisses: 1,
      attemptedProviders: routePlan.primary.attempts,
      selectionReason: "Selected Google Translate Free.",
      fallbackTriggered: false,
      primaryFailureReason: failureReason,
      pendingCacheWrites: [],
    };
    const domResult = {
      translatedNodes: 0,
      mutations: [],
    };
    const assembledResult = {
      status: "failed" as const,
      provider: "google-translate-free" as const,
      sourceLanguage: "en",
      targetLanguage: "fr",
      translatedNodes: 0,
      mutations: [],
    };

    mocks.planTranslationRoute.mockResolvedValue(routePlan);
    mocks.executeTranslationTexts.mockResolvedValueOnce(failedExecutionResult);
    mocks.applyDomTranslations.mockImplementation(async (_root, resolver) => {
      expect(await resolver(["First"])).toEqual(new Map());
      expect(await resolver(["Second"])).toEqual(new Map());
      return domResult;
    });
    mocks.assembleTranslationResult.mockResolvedValue(assembledResult);

    const result = await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        body: {
          tagName: "BODY",
        },
        documentElement: {
          tagName: "HTML",
        },
      } as unknown as Document,
    );

    expect(mocks.executeTranslationTexts).toHaveBeenCalledTimes(1);
    expect(mocks.executeTranslationTexts).toHaveBeenCalledWith(routePlan, ["First"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });
    expect(mocks.assembleTranslationResult).toHaveBeenCalledWith(
      routePlan,
      expect.objectContaining({
        primaryFailureReason: failureReason,
      }),
      domResult,
      expect.any(Object),
    );
    expect(result).toEqual(assembledResult);
  });

  it("returns a failed result when the page does not expose a translatable root element", async () => {
    const routePlan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
        performanceTracingEnabled: true,
      },
      primary: {
        providerId: "ollama",
        providerContext: {
          transport: "http-api",
        },
        providerVariant: "http-api",
        selectionReason:
          "Selected Ollama because it is the configured fallback provider. Strict selected-provider routing does not inspect any other provider.",
        attempts: [
          {
            providerId: "ollama",
            transport: "http-api",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "Ollama is the selected fallback provider and is ready for this request.",
          },
        ],
      },
      fallbacks: [],
      fallbackPolicy: {},
    };

    mocks.planTranslationRoute.mockResolvedValue(routePlan);

    const result = await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        body: null,
        documentElement: null,
      } as unknown as Document,
    );

    expect(mocks.applyDomTranslations).not.toHaveBeenCalled();
    expect(mocks.executeTranslationTexts).not.toHaveBeenCalled();
    expect(mocks.recordTranslationPerformanceSample).toHaveBeenCalledWith(
      expect.objectContaining({
        siteHost: "example.test",
        status: "failed",
        providerId: "ollama",
        translatedNodes: 0,
        requestedTextCount: 0,
        uniqueTextCount: 0,
        providerTextCount: 0,
        batchCount: 0,
        providerCallCount: 0,
      }),
    );
    expect(result).toEqual({
      status: "failed",
      provider: "ollama",
      sourceLanguage: "en",
      targetLanguage: "fr",
      translatedNodes: 0,
      mutations: [],
      selectionReason:
        "Selected Ollama because it is the configured fallback provider. Strict selected-provider routing does not inspect any other provider. The page does not expose a translatable root element.",
      cacheHits: 0,
      cacheMisses: 0,
      latestRouteTrace: {
        requestedSourceLanguage: "en",
        requestedTargetLanguage: "fr",
        selectedProvider: "ollama",
        selectedTransport: "http-api",
        selectedProviderVariant: "http-api",
        selectionReason:
          "Selected Ollama because it is the configured fallback provider. Strict selected-provider routing does not inspect any other provider.",
        attempts: [
          {
            providerId: "ollama",
            transport: "http-api",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "Ollama is the selected fallback provider and is ready for this request.",
          },
        ],
        cacheHits: 0,
        cacheMisses: 0,
        fallbackTriggered: false,
        domTranslationState: "idle",
        outcome: "translation-failed",
        detail: "The page does not expose a translatable root element.",
        updatedAt: expect.any(String),
      },
      attemptedProviders: [
        {
          providerId: "ollama",
          transport: "http-api",
          state: "ready",
          available: true,
          pairSupported: true,
          reasonCode: "selected",
          stage: "route",
          reason: "Ollama is the selected fallback provider and is ready for this request.",
        },
      ],
    });
  });
});
