import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  dispatchExecutionTranslate: vi.fn(),
  dispatchExecutionTranslateBatch: vi.fn(),
  getCachedTranslationResult: vi.fn(),
  getTranslationProviderById: vi.fn(),
}));

vi.mock("~/lib/domains/translation/cache", () => ({
  getCachedTranslationResult: mocks.getCachedTranslationResult,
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

vi.mock("~/lib/domains/translation/providers/base", () => ({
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
    mocks.getCachedTranslationResult.mockResolvedValue({
      hit: false,
      entry: undefined,
    });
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
          selectionReason: "Explicit auto-fallback queued WASM NMT.",
          attempts: [],
        },
      ],
      fallbackPolicy: {
        mode: "strict-selected-provider" as const,
      },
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

  it("returns a failed strict result when the selected provider becomes unreachable during execution", async () => {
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
      fallbackPolicy: {
        mode: "strict-selected-provider" as const,
      },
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
