import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  planTranslationRoute: vi.fn(),
  executeTranslationTexts: vi.fn(),
  applyDomTranslations: vi.fn(),
  assembleTranslationResult: vi.fn(),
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

  it("composes the four stable pipeline stages and threads cache context through execution", async () => {
    const routePlan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: true,
        translationCacheEnabled: true,
        maxCacheEntries: 25,
      },
      candidates: [
        {
          providerId: "gateway",
          providerContext: {
            transport: "http-api",
            baseUrl: "https://gateway.example.test/v1",
            model: "openai/gpt-4.1-mini",
          },
          providerVariant:
            "http-api|base=https://gateway.example.test/v1|model=openai/gpt-4.1-mini",
          selectionReason: "Selected AI Gateway because it is ready.",
          attempts: [],
        },
      ],
      primary: {
        providerId: "gateway",
        providerContext: {
          transport: "http-api",
          baseUrl: "https://gateway.example.test/v1",
          model: "openai/gpt-4.1-mini",
        },
        providerVariant: "http-api|base=https://gateway.example.test/v1|model=openai/gpt-4.1-mini",
        selectionReason: "Selected AI Gateway because it is ready.",
        attempts: [],
      },
    };
    const executionResult = {
      selectedCandidate: routePlan.primary,
      translations: new Map([
        ["Hello", "bonjour"],
        ["world", "monde"],
      ]),
      cacheHits: 1,
      cacheMisses: 1,
      attemptedProviders: [],
      selectionReason: "Selected AI Gateway because it is ready.",
      fallbackTriggered: false,
      executionHost: "background" as const,
      executionMode: "single" as const,
      pendingCacheWrites: [],
    };
    const domResult = {
      translatedNodes: 2,
      mutations: [
        {
          originalText: "Hello",
          translatedText: "bonjour",
        },
        {
          originalText: "world",
          translatedText: "monde",
        },
      ],
    };
    const assembledResult = {
      status: "success" as const,
      provider: "gateway" as const,
      sourceLanguage: "en",
      targetLanguage: "fr",
      translatedNodes: 2,
      mutations: domResult.mutations,
      selectionReason: "Selected AI Gateway because it is ready.",
      cacheHits: 1,
      cacheMisses: 1,
      executionHost: "background" as const,
      executionMode: "single" as const,
      latestRouteTrace: {
        requestedTargetLanguage: "fr",
        attempts: [],
        outcome: "translation-success" as const,
        updatedAt: "2026-04-18T00:00:00.000Z",
      },
      attemptedProviders: [],
    };

    mocks.planTranslationRoute.mockResolvedValue(routePlan);
    mocks.executeTranslationTexts.mockResolvedValue(executionResult);
    mocks.applyDomTranslations.mockImplementation(async (_root, resolver) => {
      const translations = await resolver(["Hello", "world"]);
      expect(translations.get("Hello")).toBe("bonjour");
      expect(translations.get("world")).toBe("monde");
      return domResult;
    });
    mocks.assembleTranslationResult.mockResolvedValue(assembledResult);

    const onSession = vi.fn();
    const result = await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
        maxNodes: 12,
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
        lazy: true,
        persistent: true,
        onSession,
      },
    );

    expect(mocks.planTranslationRoute).toHaveBeenCalledWith(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
        maxNodes: 12,
      },
      {
        allowedProviderIds: undefined,
      },
    );
    expect(mocks.applyDomTranslations).toHaveBeenCalledWith(
      expect.objectContaining({
        tagName: "BODY",
      }),
      expect.any(Function),
      {
        maxNodes: 12,
        lazy: true,
        persistent: true,
        onSession,
      },
    );
    expect(mocks.executeTranslationTexts).toHaveBeenCalledWith(routePlan, ["Hello", "world"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });
    expect(mocks.assembleTranslationResult).toHaveBeenCalledWith(
      routePlan,
      executionResult,
      domResult,
      {
        persistent: true,
        translationStartedAt: 1000,
        cacheContext: {
          url: "https://example.test/page",
          enabled: true,
          maxEntries: 25,
        },
      },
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
      },
      candidates: [
        {
          providerId: "gateway",
          providerContext: {
            transport: "http-api",
          },
          providerVariant: "http-api",
          selectionReason: "Selected AI Gateway because it is ready.",
          attempts: [
            {
              providerId: "gateway",
              transport: "http-api",
              state: "ready",
              available: true,
              pairSupported: true,
              reasonCode: "selected",
              stage: "route",
              reason: "Selected AI Gateway because it is ready.",
            },
          ],
        },
      ],
      primary: {
        providerId: "gateway",
        providerContext: {
          transport: "http-api",
        },
        providerVariant: "http-api",
        selectionReason: "Selected AI Gateway because it is ready.",
        attempts: [
          {
            providerId: "gateway",
            transport: "http-api",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "Selected AI Gateway because it is ready.",
          },
        ],
      },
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
    expect(mocks.assembleTranslationResult).not.toHaveBeenCalled();
    expect(result).toEqual({
      status: "failed",
      provider: "gateway",
      sourceLanguage: "en",
      targetLanguage: "fr",
      translatedNodes: 0,
      mutations: [],
      selectionReason:
        "Selected AI Gateway because it is ready. The page does not expose a translatable root element.",
      cacheHits: 0,
      cacheMisses: 0,
      latestRouteTrace: {
        requestedSourceLanguage: "en",
        requestedTargetLanguage: "fr",
        selectedProvider: "gateway",
        selectedTransport: "http-api",
        selectedProviderVariant: "http-api",
        selectionReason: "Selected AI Gateway because it is ready.",
        attempts: [
          {
            providerId: "gateway",
            transport: "http-api",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "Selected AI Gateway because it is ready.",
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
          providerId: "gateway",
          transport: "http-api",
          state: "ready",
          available: true,
          pairSupported: true,
          reasonCode: "selected",
          stage: "route",
          reason: "Selected AI Gateway because it is ready.",
        },
      ],
    });
  });

  it("synthesizes a stable execution result when DOM translation finishes without requesting text execution", async () => {
    const routePlan = {
      request: {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      settings: {
        cacheEnabled: false,
        translationCacheEnabled: false,
        maxCacheEntries: 10,
      },
      candidates: [
        {
          providerId: "wasm-nmt",
          providerContext: {
            transport: "local-runtime",
          },
          providerVariant: "local-runtime",
          selectionReason: "Selected WASM NMT because it is ready.",
          attempts: [],
        },
      ],
      primary: {
        providerId: "wasm-nmt",
        providerContext: {
          transport: "local-runtime",
        },
        providerVariant: "local-runtime",
        selectionReason: "Selected WASM NMT because it is ready.",
        attempts: [],
      },
    };
    const domResult = {
      translatedNodes: 0,
      mutations: [],
    };

    mocks.planTranslationRoute.mockResolvedValue(routePlan);
    mocks.applyDomTranslations.mockResolvedValue(domResult);
    mocks.assembleTranslationResult.mockImplementation(async (_plan, executionResult) => ({
      status: "failed" as const,
      provider: executionResult.selectedCandidate.providerId,
      sourceLanguage: "en",
      targetLanguage: "fr",
      translatedNodes: 0,
      mutations: [],
      selectionReason: executionResult.selectionReason,
      cacheHits: executionResult.cacheHits,
      cacheMisses: executionResult.cacheMisses,
      executionHost: executionResult.executionHost,
      executionMode: executionResult.executionMode,
      attemptedProviders: executionResult.attemptedProviders,
    }));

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

    expect(mocks.executeTranslationTexts).not.toHaveBeenCalled();
    expect(mocks.assembleTranslationResult).toHaveBeenCalledWith(
      routePlan,
      expect.objectContaining({
        selectedCandidate: routePlan.primary,
        translations: new Map(),
        cacheHits: 0,
        cacheMisses: 0,
        selectionReason: "Selected WASM NMT because it is ready.",
        fallbackTriggered: false,
        pendingCacheWrites: [],
      }),
      domResult,
      expect.objectContaining({
        cacheContext: {
          url: "https://example.test/page",
          enabled: false,
          maxEntries: 10,
        },
      }),
    );
    expect(result).toEqual({
      status: "failed",
      provider: "wasm-nmt",
      sourceLanguage: "en",
      targetLanguage: "fr",
      translatedNodes: 0,
      mutations: [],
      selectionReason: "Selected WASM NMT because it is ready.",
      cacheHits: 0,
      cacheMisses: 0,
      executionHost: undefined,
      executionMode: undefined,
      attemptedProviders: [],
    });
  });
});
