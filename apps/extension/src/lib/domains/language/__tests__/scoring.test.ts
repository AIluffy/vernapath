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

vi.mock("../normalization/locale-map", () => ({
  CANONICAL_LOCALE_CODES: ["en", "fr", "zh"],
  LOCALE_ALIAS_MAP: {
    en: "en",
    fr: "fr",
    zh: "zh",
  },
  LANGUAGE_SWITCH_PRIORITY: ["dom-click", "url-path", "query-param", "hreflang", "unknown"],
}));

import {
  findConflictingDetectors,
  inferPageLanguage,
  resolvePrimarySwitchMode,
} from "../detection/scoring";

describe("language scoring", () => {
  it("prefers visible page text over conflicting html lang when the text signal is strong", () => {
    const pageLanguage = inferPageLanguage([
      {
        detector: "text-sampling",
        languages: ["zh"],
        confidence: 0.78,
      },
      {
        detector: "locale-url",
        languages: ["fr"],
        switchMode: "url-path",
        confidence: 0.78,
      },
      {
        detector: "html-lang",
        languages: ["en"],
        confidence: 0.92,
      },
    ]);

    expect(pageLanguage).toBe("zh");
  });

  it("prefers explicit locale URL evidence over conflicting html lang", () => {
    const pageLanguage = inferPageLanguage([
      {
        detector: "locale-url",
        languages: ["fr"],
        switchMode: "url-path",
        confidence: 0.78,
      },
      {
        detector: "html-lang",
        languages: ["en"],
        confidence: 0.92,
      },
    ]);

    expect(pageLanguage).toBe("fr");
  });

  it("does not infer page language from switcher-only detector languages", () => {
    const pageLanguage = inferPageLanguage([
      {
        detector: "dom-language-menu",
        languages: ["fr", "de"],
        switchMode: "dom-click",
        confidence: 0.92,
      },
    ]);

    expect(pageLanguage).toBeUndefined();
  });

  it("keeps native switch ordering stable with dom-click ahead of url and query paths", () => {
    const switchMode = resolvePrimarySwitchMode([
      {
        detector: "locale-query",
        languages: ["fr"],
        switchMode: "query-param",
        confidence: 0.72,
      },
      {
        detector: "locale-url",
        languages: ["de"],
        switchMode: "url-path",
        confidence: 0.78,
      },
      {
        detector: "dom-language-menu",
        languages: ["en", "de", "fr"],
        switchMode: "dom-click",
        confidence: 0.82,
      },
    ]);

    expect(switchMode).toBe("dom-click");
  });

  it("identifies low-level detector conflicts for escalation checks", () => {
    const conflictingDetectors = findConflictingDetectors([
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
        detector: "text-sampling",
        languages: ["ja"],
        confidence: 0.46,
      },
    ]);

    expect(conflictingDetectors).toEqual(["html-lang:en", "locale-url:fr", "text-sampling:ja"]);
  });
});
