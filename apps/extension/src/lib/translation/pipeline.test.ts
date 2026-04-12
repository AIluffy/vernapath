import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { TranslationProviderContext } from "~/lib/translation/providers/base";

const mocks = vi.hoisted(() => {
  const providers: Record<
    string,
    {
      id: string;
      meta: {
        label: string;
        description: string;
        transport: "http-api" | "browser-direct" | "local-runtime";
      };
    }
  > = {
    chatgpt: {
      id: "chatgpt",
      meta: {
        label: "ChatGPT",
        description: "Gateway-backed provider.",
        transport: "http-api",
      },
    },
    lmstudio: {
      id: "lmstudio",
      meta: {
        label: "LM Studio",
        description: "Local OpenAI-compatible provider.",
        transport: "http-api",
      },
    },
  };

  const settings = {
    cacheEnabled: true,
    translationCacheEnabled: true,
    maxCacheEntries: 25,
  };

  const primaryRouteContext: TranslationProviderContext = {
    transport: "http-api",
    baseUrl: "https://gateway.example/v1/",
    model: "gpt-4o-mini",
  };

  const fallbackRouteContext: TranslationProviderContext = {
    transport: "http-api",
    baseUrl: "http://localhost:1234/v1/",
    model: "qwen2.5-7b-instruct",
  };

  const resolveTranslationProviderRoute = vi.fn(
    async (_input: unknown, context?: { excludedProviderIds?: string[] }) => {
      if (context?.excludedProviderIds?.includes("chatgpt")) {
        return {
          providerId: "lmstudio",
          providerContext: fallbackRouteContext,
          attempts: [
            {
              providerId: "chatgpt",
              transport: "http-api",
              state: "ready",
              available: true,
              pairSupported: true,
              reasonCode: "failed",
              stage: "fallback",
              reason:
                "Selected ChatGPT because it is ready. Primary translation failed: upstream unavailable.",
            },
            {
              providerId: "lmstudio",
              transport: "http-api",
              state: "ready",
              available: true,
              pairSupported: true,
              reasonCode: "selected",
              stage: "fallback",
              reason:
                "Selected LM Studio because it is the first ready provider remaining in the local-first fallback order.",
            },
          ],
          reason:
            "Selected LM Studio because it is the first ready provider remaining in the local-first fallback order.",
        };
      }

      return {
        providerId: "chatgpt",
        providerContext: primaryRouteContext,
        attempts: [
          {
            providerId: "chatgpt",
            transport: "http-api",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason:
              "Selected ChatGPT because the curated adapter is ready and allowed by the current transport policy.",
          },
        ],
        reason:
          "Selected ChatGPT because the curated adapter is ready and allowed by the current transport policy.",
      };
    },
  );

  const translateWithManagedTranslationProvider = vi.fn(
    async (providerId: string, request: { text: string }) => {
      if (providerId === "chatgpt") {
        return "bonjour";
      }

      return `${request.text} via ${providerId}`;
    },
  );

  const translateBatchWithManagedTranslationProvider = vi.fn(
    async (_providerId: string, request: { texts: string[] }) =>
      request.texts.map((text) => `${text} translated`),
  );

  const getCachedTranslationResult = vi.fn(async () => ({
    hit: false,
    entry: null,
  }));

  const setCachedTranslationResult = vi.fn(async () => ({
    key: "cache-key",
    scope: "https://example.test/*",
    sourceTextHash: "hash",
    targetLanguage: "fr",
    providerId: "chatgpt",
    providerVariant: "http-api|base=https://gateway.example/v1|model=gpt-4o-mini",
    translatedText: "bonjour",
    createdAt: new Date().toISOString(),
    expiresAt: Date.now() + 1000,
  }));

  const createDomTranslatorEngine = vi.fn(() => ({
    translate: async ({
      root,
      persistent,
      resolveTranslations,
    }: {
      root: Element;
      persistent?: boolean;
      resolveTranslations: (texts: string[]) => Promise<Map<string, string>>;
    }) => {
      const translations = await resolveTranslations(["Hello"]);
      return {
        translatedNodes: 1,
        mutations: [
          {
            originalText: "Hello",
            translatedText: translations.get("Hello") ?? "Hello",
          },
        ],
        session: {
          root,
          persistent: Boolean(persistent),
          observe: vi.fn(),
          restore: vi.fn(async () => {}),
        },
      };
    },
    restore: vi.fn(async () => {}),
  }));

  return {
    providers,
    settings,
    resolveTranslationProviderRoute,
    translateWithManagedTranslationProvider,
    translateBatchWithManagedTranslationProvider,
    getCachedTranslationResult,
    setCachedTranslationResult,
    requestOffscreenTask: vi.fn(),
    createDomTranslatorEngine,
    primaryRouteContext,
    fallbackRouteContext,
  };
});

vi.mock("~/lib/storage/settings", () => ({
  getSettings: vi.fn(async () => mocks.settings),
}));

vi.mock("~/utils", () => ({
  normalizeWhitespace: (value: string) => value.trim().replace(/\s+/g, " "),
}));

vi.mock("~/lib/translation/router", () => ({
  resolveTranslationProviderRoute: mocks.resolveTranslationProviderRoute,
}));

vi.mock("~/lib/translation/providers/base", () => ({
  getTranslationProviderById: vi.fn((providerId: keyof typeof mocks.providers) => {
    const provider = mocks.providers[providerId];
    if (!provider) {
      return null;
    }

    return {
      ...provider,
      translate: vi.fn(async (request: { text: string }) => `${request.text} translated`),
      translateBatch: vi.fn(async (request: { texts: string[] }) =>
        request.texts.map((text) => `${text} translated by ${providerId}`),
      ),
    };
  }),
  getTranslationProviderVariant: vi.fn(
    (providerId: keyof typeof mocks.providers, context?: TranslationProviderContext) => {
      const transport =
        context?.transport ?? mocks.providers[providerId]?.meta.transport ?? "http-api";
      const segments: string[] = [transport];

      if (context?.baseUrl && (providerId === "chatgpt" || providerId === "lmstudio")) {
        segments.push(`base=${context.baseUrl.replace(/\/+$/, "")}`);
      }

      if (context?.model && (providerId === "chatgpt" || providerId === "lmstudio")) {
        segments.push(`model=${context.model.replace(/\/+$/, "")}`);
      }

      return segments.join("|");
    },
  ),
  isAnylangTranslationProvider: vi.fn((providerId: string) => providerId === "chatgpt"),
}));

vi.mock("~/lib/translation/cache", () => ({
  getCachedTranslationResult: mocks.getCachedTranslationResult,
  setCachedTranslationResult: mocks.setCachedTranslationResult,
}));

vi.mock("~/lib/messaging/rpc", () => ({
  requestOffscreenTask: mocks.requestOffscreenTask,
}));

vi.mock("~/lib/translation/dom/domtranslator-engine", () => ({
  createDomTranslatorEngine: mocks.createDomTranslatorEngine,
}));

vi.mock("~/lib/translation/provider-status", () => ({
  translateWithManagedTranslationProvider: mocks.translateWithManagedTranslationProvider,
  translateBatchWithManagedTranslationProvider: mocks.translateBatchWithManagedTranslationProvider,
}));

vi.mock("~/lib/shared/logger", () => ({
  createLogger: () => ({
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

vi.mock("~/lib/shared/metrics", () => ({
  incrementMetric: vi.fn(),
  recordDuration: vi.fn(),
}));

import { runTranslationPipeline } from "./pipeline";

function createDocumentRef(): Document {
  return {
    body: {
      tagName: "BODY",
    },
    documentElement: {
      tagName: "HTML",
    },
  } as unknown as Document;
}

describe("runTranslationPipeline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("window", {
      location: {
        href: "https://example.test/page",
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("pins the routed provider variant for cache lookups, cache writes, and route traces", async () => {
    const result = await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      createDocumentRef(),
    );

    expect(result.status).toBe("success");
    expect(result.provider).toBe("chatgpt");
    expect(mocks.getCachedTranslationResult).toHaveBeenCalledWith(
      "https://example.test/page",
      "Hello",
      "fr",
      "chatgpt",
      "http-api|base=https://gateway.example/v1|model=gpt-4o-mini",
    );
    expect(mocks.setCachedTranslationResult).toHaveBeenCalledWith(
      "https://example.test/page",
      "Hello",
      "fr",
      "chatgpt",
      "http-api|base=https://gateway.example/v1|model=gpt-4o-mini",
      "bonjour",
      25,
    );
    expect(result.latestRouteTrace?.selectedProviderVariant).toBe(
      "http-api|base=https://gateway.example/v1|model=gpt-4o-mini",
    );
  });

  it("keeps cache identity distinct when the routed ChatGPT baseUrl or model changes", async () => {
    mocks.resolveTranslationProviderRoute
      .mockImplementationOnce(async () => ({
        providerId: "chatgpt",
        providerContext: {
          transport: "http-api",
          baseUrl: "https://gateway.example/v1/",
          model: "gpt-4o-mini",
        },
        attempts: [
          {
            providerId: "chatgpt",
            transport: "http-api",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "Selected ChatGPT because it is ready.",
          },
        ],
        reason: "Selected ChatGPT because it is ready.",
      }))
      .mockImplementationOnce(async () => ({
        providerId: "chatgpt",
        providerContext: {
          transport: "http-api",
          baseUrl: "https://gateway-alt.example/v1/",
          model: "gpt-4o-mini",
        },
        attempts: [
          {
            providerId: "chatgpt",
            transport: "http-api",
            state: "ready",
            available: true,
            pairSupported: true,
            reasonCode: "selected",
            stage: "route",
            reason: "Selected ChatGPT because it is ready.",
          },
        ],
        reason: "Selected ChatGPT because it is ready.",
      }));

    await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      createDocumentRef(),
    );

    await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      createDocumentRef(),
    );

    expect(mocks.getCachedTranslationResult).toHaveBeenNthCalledWith(
      1,
      "https://example.test/page",
      "Hello",
      "fr",
      "chatgpt",
      "http-api|base=https://gateway.example/v1|model=gpt-4o-mini",
    );
    expect(mocks.getCachedTranslationResult).toHaveBeenNthCalledWith(
      2,
      "https://example.test/page",
      "Hello",
      "fr",
      "chatgpt",
      "http-api|base=https://gateway-alt.example/v1|model=gpt-4o-mini",
    );
    expect(mocks.setCachedTranslationResult).toHaveBeenNthCalledWith(
      1,
      "https://example.test/page",
      "Hello",
      "fr",
      "chatgpt",
      "http-api|base=https://gateway.example/v1|model=gpt-4o-mini",
      "bonjour",
      25,
    );
    expect(mocks.setCachedTranslationResult).toHaveBeenNthCalledWith(
      2,
      "https://example.test/page",
      "Hello",
      "fr",
      "chatgpt",
      "http-api|base=https://gateway-alt.example/v1|model=gpt-4o-mini",
      "bonjour",
      25,
    );
  });

  it("updates the selected provider variant after fast fallback and keeps the fallback cache identity truthful", async () => {
    mocks.translateWithManagedTranslationProvider.mockImplementationOnce(async () => {
      throw new Error("upstream unavailable");
    });
    mocks.translateWithManagedTranslationProvider.mockImplementationOnce(
      async (_providerId: string, request: { text: string }) => `${request.text} via lmstudio`,
    );

    const result = await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      createDocumentRef(),
    );

    expect(result.status).toBe("success");
    expect(result.provider).toBe("lmstudio");
    expect(result.selectionReason).toContain("Fast fallback engaged");
    expect(mocks.getCachedTranslationResult).toHaveBeenCalledWith(
      "https://example.test/page",
      "Hello",
      "fr",
      "chatgpt",
      "http-api|base=https://gateway.example/v1|model=gpt-4o-mini",
    );
    expect(mocks.setCachedTranslationResult).toHaveBeenCalledWith(
      "https://example.test/page",
      "Hello",
      "fr",
      "lmstudio",
      "http-api|base=http://localhost:1234/v1|model=qwen2.5-7b-instruct",
      "Hello via lmstudio",
      25,
    );
    expect(result.latestRouteTrace?.selectedProviderVariant).toBe(
      "http-api|base=http://localhost:1234/v1|model=qwen2.5-7b-instruct",
    );
    expect(result.latestRouteTrace?.fallbackTriggered).toBe(true);
    expect(result.latestRouteTrace?.primaryFailureReason).toBe("upstream unavailable");
    expect(result.attemptedProviders).toEqual([
      expect.objectContaining({
        providerId: "chatgpt",
        reasonCode: "failed",
        stage: "fallback",
      }),
      expect.objectContaining({
        providerId: "chatgpt",
        reasonCode: "failed",
        stage: "fallback",
      }),
      expect.objectContaining({
        providerId: "lmstudio",
        reasonCode: "fallback-selected",
        stage: "fallback",
      }),
    ]);
  });

  it("preserves providerContext and offscreen execution truth for AI batch routing", async () => {
    mocks.requestOffscreenTask.mockResolvedValueOnce({
      task: "translation.batch",
      providerId: "chatgpt",
      translatedTexts: ["bonjour", "monde"],
    });
    mocks.createDomTranslatorEngine.mockReturnValueOnce({
      translate: async ({
        root,
        persistent,
        resolveTranslations,
      }: {
        root: Element;
        persistent?: boolean;
        resolveTranslations: (texts: string[]) => Promise<Map<string, string>>;
      }) => {
        const translations = await resolveTranslations(["Hello", "world"]);
        return {
          translatedNodes: 2,
          mutations: [
            {
              originalText: "Hello",
              translatedText: translations.get("Hello") ?? "Hello",
            },
            {
              originalText: "world",
              translatedText: translations.get("world") ?? "world",
            },
          ],
          session: {
            root,
            persistent: Boolean(persistent),
            observe: vi.fn(),
            restore: vi.fn(async () => {}),
          },
        };
      },
      restore: vi.fn(async () => {}),
    });

    const result = await runTranslationPipeline(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      createDocumentRef(),
    );

    expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
      task: "translation.batch",
      providerId: "chatgpt",
      sourceLanguage: "en",
      targetLanguage: "fr",
      texts: ["Hello", "world"],
      providerContext: {
        transport: "http-api",
        baseUrl: "https://gateway.example/v1/",
        model: "gpt-4o-mini",
      },
    });
    expect(result.usedOffscreen).toBe(true);
    expect(result.latestRouteTrace).toEqual(
      expect.objectContaining({
        selectedProvider: "chatgpt",
        selectedProviderVariant: "http-api|base=https://gateway.example/v1|model=gpt-4o-mini",
        usedOffscreen: true,
        usedBatch: true,
      }),
    );
  });
});
