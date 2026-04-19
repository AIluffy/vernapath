import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  planTranslationRoute: vi.fn(),
  executeTranslationTexts: vi.fn(),
  executeAutoFallbackTranslationTexts: vi.fn(),
  applyDomTranslations: vi.fn(),
  assembleTranslationResult: vi.fn(),
}));

vi.mock("../plan-translation-route", () => ({
  planTranslationRoute: mocks.planTranslationRoute,
}));

vi.mock("../execute-translation-texts", () => ({
  executeTranslationTexts: mocks.executeTranslationTexts,
  executeAutoFallbackTranslationTexts: mocks.executeAutoFallbackTranslationTexts,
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

  it("runs the strict selected-provider pipeline with a single primary candidate", async () => {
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
      fallbackPolicy: {
        mode: "strict-selected-provider" as const,
      },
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
    );

    expect(mocks.executeTranslationTexts).toHaveBeenCalledWith(routePlan, ["Hello"], {
      url: "https://example.test/page",
      enabled: true,
      maxEntries: 25,
    });
    expect(mocks.executeAutoFallbackTranslationTexts).not.toHaveBeenCalled();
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
      fallbackPolicy: {
        mode: "strict-selected-provider" as const,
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
