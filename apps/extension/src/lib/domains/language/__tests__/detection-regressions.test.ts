import { describe, expect, it } from "vite-plus/test";

import { detectHreflangAlternates } from "../detection/hreflang";
import { detectLocaleFromQuery } from "../detection/locale-query";
import { detectLocaleFromUrl } from "../detection/locale-url";
import { detectTextSampleLanguage } from "../detection/text-sampling";
import { normalizeLocaleCode } from "../normalization/locale-normalizer";

describe("language detection regressions", () => {
  it("does not treat ordinary URL path segments as locale codes", () => {
    const probe = detectLocaleFromUrl("https://example.test/products/about");

    expect(probe.languages).toEqual([]);
    expect(probe.switchMode).toBeUndefined();
  });

  it("does not treat ordinary query values as locale codes", () => {
    const probe = detectLocaleFromQuery("https://example.test/?lang=products");

    expect(probe.languages).toEqual([]);
    expect(probe.switchMode).toBeUndefined();
  });

  it("ignores x-default hreflang alternates", () => {
    const documentRef = {
      querySelectorAll: () => [
        { hreflang: "x-default", href: "https://example.test/" },
        { hreflang: "fr", href: "https://example.test/fr/" },
      ],
    } as unknown as Document;

    expect(detectHreflangAlternates(documentRef).languages).toEqual(["fr"]);
  });

  it("normalizes only supported locale codes and aliases", () => {
    expect(normalizeLocaleCode("en-US")).toBe("en-US");
    expect(normalizeLocaleCode("english")).toBe("en");
    expect(normalizeLocaleCode("ko")).toBe("ko");
    expect(normalizeLocaleCode("fr-CA")).toBe("fr-CA");
    expect(normalizeLocaleCode("es-MX")).toBe("es-MX");
    expect(normalizeLocaleCode("it")).toBe("it");
    expect(normalizeLocaleCode("nl")).toBe("nl");
    expect(normalizeLocaleCode("products")).toBeUndefined();
    expect(normalizeLocaleCode("x-default")).toBeUndefined();
  });

  it("detects legitimate BCP47 locale variants in URL and query signals", () => {
    expect(detectLocaleFromUrl("https://example.test/fr-CA/products").languages).toEqual(["fr-CA"]);
    expect(detectLocaleFromQuery("https://example.test/?locale=es-MX").languages).toEqual([
      "es-MX",
    ]);
  });

  it("keeps short CJK snippets as weak text evidence", () => {
    const documentRef = {
      body: {
        innerText: "新品上市 the and you for with from",
      },
    } as unknown as Document;

    const probe = detectTextSampleLanguage(documentRef);

    expect(probe.languages).toEqual(["zh"]);
    expect(probe.confidence).toBeLessThan(0.45);
  });
});
