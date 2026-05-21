import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getStoredTranslationCache: vi.fn(),
  setStoredTranslationCache: vi.fn(),
  incrementMetric: vi.fn(),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredTranslationCache: mocks.getStoredTranslationCache,
  setStoredTranslationCache: mocks.setStoredTranslationCache,
}));

vi.mock("~/lib/domains/language/recipe-cache", () => ({
  createRecipePathPattern: (pathname: string) => pathname,
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  incrementMetric: mocks.incrementMetric,
}));

function createStoredEntry(input: {
  key: string;
  scope?: string;
  sourceTextHash?: string;
  targetLanguage?: string;
  providerId?: string;
  providerVariant?: string;
  translatedText: string;
  expiresAt: number;
}) {
  return {
    key: input.key,
    scope: input.scope ?? "https://example.test/docs/page",
    sourceTextHash: input.sourceTextHash ?? "hash",
    targetLanguage: input.targetLanguage ?? "zh-CN",
    providerId: input.providerId ?? "ollama",
    providerVariant: input.providerVariant ?? "http-api|model=qwen",
    translatedText: input.translatedText,
    createdAt: "2026-05-21T00:00:00.000Z",
    expiresAt: input.expiresAt,
  };
}

describe("translation cache persistence", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getStoredTranslationCache.mockResolvedValue({});
    mocks.setStoredTranslationCache.mockResolvedValue(undefined);
  });

  it("persists batched cache writes with a single storage update", async () => {
    const { getCachedTranslationResult, setCachedTranslationResults } = await import("../cache");

    await setCachedTranslationResults([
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
    ]);

    expect(mocks.setStoredTranslationCache).toHaveBeenCalledTimes(1);

    const cached = await getCachedTranslationResult(
      "https://example.test/docs/page",
      "Hello",
      "fr",
      "gateway",
      "http-api|model=test",
    );

    expect(cached).toEqual({
      hit: true,
      entry: expect.objectContaining({
        translatedText: "bonjour",
        targetLanguage: "fr",
        providerId: "gateway",
      }),
    });
  });

  it("looks up translation cache entries in one hydrated batch", async () => {
    const { getCachedTranslationResults, setCachedTranslationResults } = await import("../cache");

    await setCachedTranslationResults(
      [
        {
          url: "https://example.test/docs/page",
          text: "Hello",
          targetLanguage: "zh-CN",
          providerId: "ollama",
          providerVariant: "http-api|model=qwen",
          translatedText: "你好",
        },
      ],
      200,
    );

    const results = await getCachedTranslationResults([
      {
        url: "https://example.test/docs/page",
        text: "Hello",
        targetLanguage: "zh-CN",
        providerId: "ollama",
        providerVariant: "http-api|model=qwen",
      },
      {
        url: "https://example.test/docs/page",
        text: "World",
        targetLanguage: "zh-CN",
        providerId: "ollama",
        providerVariant: "http-api|model=qwen",
      },
    ]);

    expect(results[0]?.hit).toBe(true);
    expect(results[0]?.entry?.translatedText).toBe("你好");
    expect(results[1]?.hit).toBe(false);
  });

  it("hydrates a cold batch lookup once and prunes stale stored entries", async () => {
    const freshEntry = createStoredEntry({
      key: "https://example.test/docs/page::d462e07::zh-CN::ollama::http-api|model=qwen",
      sourceTextHash: "d462e07",
      translatedText: "你好",
      expiresAt: Date.now() + 60_000,
    });
    const staleEntry = createStoredEntry({
      key: "stale-key",
      translatedText: "旧",
      expiresAt: Date.now() - 60_000,
    });
    mocks.getStoredTranslationCache.mockResolvedValue({
      [freshEntry.key]: freshEntry,
      [staleEntry.key]: staleEntry,
    });
    const { getCachedTranslationResults } = await import("../cache");

    const firstResults = await getCachedTranslationResults([
      {
        url: "https://example.test/docs/page",
        text: "Hello",
        targetLanguage: "zh-CN",
        providerId: "ollama",
        providerVariant: "http-api|model=qwen",
      },
    ]);
    const secondResults = await getCachedTranslationResults([
      {
        url: "https://example.test/docs/page",
        text: "World",
        targetLanguage: "zh-CN",
        providerId: "ollama",
        providerVariant: "http-api|model=qwen",
      },
    ]);

    expect(firstResults[0]).toEqual({
      hit: true,
      entry: expect.objectContaining({
        translatedText: "你好",
      }),
    });
    expect(secondResults[0]?.hit).toBe(false);
    expect(mocks.getStoredTranslationCache).toHaveBeenCalledTimes(1);
    expect(mocks.setStoredTranslationCache).toHaveBeenCalledWith({
      [freshEntry.key]: freshEntry,
    });
  });

  it("hydrates stale-only stored cache once and persists an empty cache", async () => {
    const staleEntry = createStoredEntry({
      key: "stale-key",
      translatedText: "旧",
      expiresAt: Date.now() - 60_000,
    });
    mocks.getStoredTranslationCache.mockResolvedValue({
      [staleEntry.key]: staleEntry,
    });
    const { getCachedTranslationResults } = await import("../cache");

    const firstResults = await getCachedTranslationResults([
      {
        url: "https://example.test/docs/page",
        text: "Hello",
        targetLanguage: "zh-CN",
        providerId: "ollama",
        providerVariant: "http-api|model=qwen",
      },
    ]);
    const secondResults = await getCachedTranslationResults([
      {
        url: "https://example.test/docs/page",
        text: "World",
        targetLanguage: "zh-CN",
        providerId: "ollama",
        providerVariant: "http-api|model=qwen",
      },
    ]);

    expect(firstResults[0]?.hit).toBe(false);
    expect(secondResults[0]?.hit).toBe(false);
    expect(mocks.getStoredTranslationCache).toHaveBeenCalledTimes(1);
    expect(mocks.setStoredTranslationCache).toHaveBeenCalledWith({});
  });
});
