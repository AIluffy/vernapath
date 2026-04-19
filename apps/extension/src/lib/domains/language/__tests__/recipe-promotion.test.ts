import { describe, expect, it, vi } from "vite-plus/test";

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

import { shouldPromoteRecipeToVerified } from "../recipe-cache";
import { shouldPromoteRecipeAfterSwitch } from "../switch-result";

describe("recipe promotion rules", () => {
  it("only promotes verified recipes for high-quality switchable capabilities", () => {
    expect(
      shouldPromoteRecipeToVerified({
        supportedLanguages: [
          {
            code: "en",
            label: "English",
            source: "site",
            available: true,
          },
        ],
        switchMode: "dom-click",
        confidence: 0.87,
      }),
    ).toBe(true);

    expect(
      shouldPromoteRecipeToVerified({
        supportedLanguages: [
          {
            code: "en",
            label: "English",
            source: "site",
            available: true,
          },
        ],
        switchMode: "dom-click",
        confidence: 0.72,
      }),
    ).toBe(false);
  });

  it("does not promote partial results and invalidates a matched recipe instead", () => {
    const decision = shouldPromoteRecipeAfterSwitch({
      verification: {
        status: "partial",
        urlMatched: true,
        documentLangMatched: false,
        textSignalChanged: false,
        targetLanguage: "fr",
        confidence: 0.33,
      },
      capability: {
        supportedLanguages: [],
        switchMode: "dom-click",
        confidence: 0.9,
        recipeMatched: true,
      },
      attemptedMode: "dom-click",
    });

    expect(decision.promote).toBe(false);
    expect(decision.invalidateMatchedRecipe).toBe(true);
  });
});
