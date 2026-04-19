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

import { decideLlmEscalation, reconcileCapabilityWithLlm } from "../llm-escalation";

describe("llm escalation", () => {
  it("does not escalate when heuristic confidence is already high", () => {
    const decision = decideLlmEscalation(
      [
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
      ],
      {
        pageLang: "en",
        supportedLanguages: [],
        switchMode: "url-path",
        confidence: 0.82,
      },
      {
        enabled: true,
        minConfidenceForSkippingLlm: 0.74,
      },
    );

    expect(decision.shouldEscalate).toBe(false);
    expect(decision.reason).toContain("High-confidence heuristic");
  });

  it("escalates only when low-confidence probes conflict or look ambiguous", () => {
    const decision = decideLlmEscalation(
      [
        {
          detector: "locale-url",
          languages: ["fr"],
          switchMode: "url-path",
          confidence: 0.48,
        },
        {
          detector: "locale-query",
          languages: ["de"],
          switchMode: "query-param",
          confidence: 0.5,
        },
      ],
      {
        pageLang: "fr",
        supportedLanguages: [],
        switchMode: "url-path",
        confidence: 0.51,
      },
      {
        enabled: true,
        minConfidenceForSkippingLlm: 0.74,
      },
    );

    expect(decision.shouldEscalate).toBe(true);
    expect(decision.reason).toContain("Conflicting detector");
  });

  it("keeps a strong heuristic page language even when LLM suggests another current language", () => {
    const reconciled = reconcileCapabilityWithLlm(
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
      {
        hasLanguageSwitcher: true,
        currentLanguage: "fr",
        supportedLanguages: ["en", "fr"],
        switchMode: "dom-click",
        localeMap: { en: "en", fr: "fr" },
        confidence: 0.7,
        reasoning: ["DOM menu looked multilingual."],
      },
    );

    expect(reconciled.pageLang).toBe("en");
    expect(reconciled.switchMode).toBe("url-path");
    expect(reconciled.supportedLanguages.map((language) => language.code)).toEqual(["en", "fr"]);
  });
});
