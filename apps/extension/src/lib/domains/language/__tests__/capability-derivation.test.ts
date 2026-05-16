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
  matchLocaleLoose: (target: string, candidates: string[]) =>
    candidates.find((candidate) => candidate.toLowerCase() === target.toLowerCase()),
}));

vi.mock("~/lib/domains/language/normalization/locale-normalizer", () => ({
  normalizeLocaleCode: (locale: string | null | undefined) => locale?.trim() || undefined,
}));

import { deriveCapabilityFromProbes } from "../capability-derivation";

describe("deriveCapabilityFromProbes", () => {
  it("uses explicit locale URL evidence as the page language when html lang conflicts", () => {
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
    ]);

    expect(capability.pageLang).toBe("fr");
    expect(capability.switchMode).toBe("url-path");
    expect(capability.supportedLanguages.map((language) => language.code)).toEqual(["fr", "en"]);
    expect(
      capability.supportedLanguages.find((language) => language.code === "fr")?.available,
    ).toBe(true);
  });

  it("keeps hreflang languages unavailable when there is no actionable switch mode", () => {
    const capability = deriveCapabilityFromProbes([
      {
        detector: "hreflang",
        languages: ["en", "fr"],
        confidence: 0.84,
      },
    ]);

    expect(capability.switchMode).toBe("unknown");
    expect(capability.supportedLanguages).toEqual([
      expect.objectContaining({ code: "en", available: false }),
      expect.objectContaining({ code: "fr", available: false }),
    ]);
  });

  it("falls back to cached switch mode when current probes cannot switch", () => {
    const capability = deriveCapabilityFromProbes(
      [
        {
          detector: "text-sampling",
          languages: ["ja"],
          confidence: 0.46,
        },
      ],
      {
        pageLang: "ja",
        supportedLanguages: [],
        switchMode: "dom-click",
        confidence: 0.6,
      },
    );

    expect(capability.pageLang).toBe("ja");
    expect(capability.switchMode).toBe("dom-click");
  });
});
