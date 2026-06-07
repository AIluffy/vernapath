import { describe, expect, it, vi } from "vite-plus/test";
import { deriveCapabilityFromProbes } from "../capability-derivation";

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
  matchLocaleLoose: (target: string, candidates: string[]) =>
    candidates.find((candidate) => candidate.toLowerCase() === target.toLowerCase()),
}));

vi.mock("~/lib/domains/language/normalization/locale-normalizer", () => ({
  normalizeLocaleCode: (locale: string | null | undefined) => locale?.trim() || undefined,
}));

describe("native first fixtures", () => {
  it("handles a fixture with only html lang", () => {
    const capability = deriveCapabilityFromProbes([
      {
        detector: "html-lang",
        languages: ["ja"],
        confidence: 0.92,
      },
    ]);

    expect(capability.pageLang).toBe("ja");
    expect(capability.switchMode).toBe("unknown");
  });

  it("handles a fixture with only hreflang alternatives", () => {
    const capability = deriveCapabilityFromProbes([
      {
        detector: "hreflang",
        languages: ["en", "fr"],
        switchMode: "hreflang",
        confidence: 0.84,
      },
    ]);

    expect(capability.supportedLanguages.map((language) => language.code)).toEqual(["en", "fr"]);
    expect(capability.switchMode).toBe("hreflang");
  });

  it("handles a fixture with only query parameter language info", () => {
    const capability = deriveCapabilityFromProbes([
      {
        detector: "locale-query",
        languages: ["de"],
        switchMode: "query-param",
        confidence: 0.72,
      },
    ]);

    expect(capability.pageLang).toBe("de");
    expect(capability.switchMode).toBe("query-param");
  });

  it("keeps dom menus unavailable when the target item is not actionable", () => {
    const capability = deriveCapabilityFromProbes([
      {
        detector: "dom-language-menu",
        languages: ["en", "fr"],
        confidence: 0.4,
      },
    ]);

    expect(capability.switchMode).toBe("unknown");
    expect(capability.supportedLanguages.every((language) => language.available === false)).toBe(
      true,
    );
  });

  it("safely downgrades when a cached recipe no longer maps to a live switch path", () => {
    const capability = deriveCapabilityFromProbes(
      [
        {
          detector: "text-sampling",
          languages: ["en"],
          confidence: 0.46,
        },
      ],
      {
        pageLang: "en",
        supportedLanguages: [
          {
            code: "en",
            label: "en",
            source: "site",
            available: true,
            active: true,
          },
          {
            code: "fr",
            label: "fr",
            source: "site",
            available: true,
          },
        ],
        switchMode: "dom-click",
        confidence: 0.88,
        recipeMatched: true,
      },
    );

    expect(capability.pageLang).toBe("en");
    expect(capability.switchMode).toBe("dom-click");
    expect(capability.supportedLanguages.some((language) => language.code === "fr")).toBe(true);
  });

  it("uses explicit locale URL and query evidence ahead of conflicting html lang", () => {
    const capability = deriveCapabilityFromProbes([
      {
        detector: "html-lang",
        languages: ["en"],
        confidence: 0.92,
      },
      {
        detector: "locale-url",
        languages: ["fr"],
        switchMode: "url-path",
        confidence: 0.78,
      },
      {
        detector: "locale-query",
        languages: ["de"],
        switchMode: "query-param",
        confidence: 0.72,
      },
    ]);

    expect(capability.pageLang).toBe("fr");
  });
});
