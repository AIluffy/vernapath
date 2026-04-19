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
});
