import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  sendStorageProxyMessage: vi.fn(),
  getStoredRecipeCache: vi.fn(),
  setStoredRecipeCache: vi.fn(),
  incrementMetric: vi.fn(),
}));

vi.mock("~/lib/platform/storage/local", () => ({
  sendStorageProxyMessage: mocks.sendStorageProxyMessage,
  shouldProxySharedStateMutation: () => false,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredRecipeCache: mocks.getStoredRecipeCache,
  setStoredRecipeCache: mocks.setStoredRecipeCache,
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  incrementMetric: mocks.incrementMetric,
}));

vi.mock("~/utils", () => ({
  clamp: (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value)),
  dedupe: <T>(items: T[]) => Array.from(new Set(items)),
  uniqueBy: <T, TValue>(items: T[], getValue: (item: T) => TValue) => {
    const seen = new Set<TValue>();
    return items.filter((item) => {
      const value = getValue(item);
      if (seen.has(value)) {
        return false;
      }

      seen.add(value);
      return true;
    });
  },
  normalizeWhitespace: (value: string) => value.replace(/\s+/g, " ").trim(),
}));

vi.mock("~/lib/domains/language/normalization/locale-matcher", () => ({
  getLocaleLabel: (locale: string) => locale,
}));

describe("recipe cache", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getStoredRecipeCache.mockResolvedValue({});
    mocks.setStoredRecipeCache.mockResolvedValue(undefined);
    vi.unstubAllGlobals();
  });

  it("stores and hydrates a verified recipe with recipe-specific capability metadata", async () => {
    const { getCachedRecipe, recipeToCapability, setCachedRecipe } =
      await import("../recipe-cache");

    const recipe = await setCachedRecipe(
      "https://example.test/docs/page",
      {
        pageLang: "en",
        supportedLanguages: [
          {
            code: "en",
            label: "English",
            source: "site",
            available: true,
            active: true,
          },
          {
            code: "fr",
            label: "French",
            source: "site",
            available: true,
          },
        ],
        switchMode: "dom-click",
        confidence: 0.91,
        capabilitySource: "heuristic",
      },
      [
        {
          detector: "dom-language-menu",
          languages: ["en", "fr"],
          switchMode: "dom-click",
          confidence: 0.91,
          metadata: {
            triggerSelectorHint: "#language-trigger",
            itemSelectorHint: "[role='menuitem']",
            languageElementMap: { fr: "#lang-fr" },
          },
        },
      ],
      {
        source: "verified",
      },
    );

    expect(recipe?.source).toBe("verified");
    expect(recipe?.lastVerifiedAt).toBeTypeOf("number");
    expect(recipe?.verificationCount).toBe(1);

    const cachedRecipe = getCachedRecipe("https://example.test/docs/page");
    const hydrated = recipeToCapability(cachedRecipe!);

    expect(hydrated.capability.capabilitySource).toBe("recipe");
    expect(hydrated.capability.recipeMatched).toBe(true);
    expect(hydrated.capability.lastRecipeVerification).toBe("success");
  });

  it("respects minimum confidence thresholds when reading cached recipes", async () => {
    const { getCachedRecipe, setCachedRecipe } = await import("../recipe-cache");

    await setCachedRecipe(
      "https://example.test/docs/page",
      {
        pageLang: "en",
        supportedLanguages: [
          {
            code: "en",
            label: "English",
            source: "site",
            available: true,
            active: true,
          },
        ],
        switchMode: "url-path",
        confidence: 0.8,
        capabilitySource: "heuristic",
      },
      [],
    );

    expect(
      getCachedRecipe("https://example.test/docs/page", {
        minConfidence: 0.81,
      }),
    ).toBeNull();
    expect(
      getCachedRecipe("https://example.test/docs/page", {
        minConfidence: 0.79,
      }),
    ).not.toBeNull();
  });
});
