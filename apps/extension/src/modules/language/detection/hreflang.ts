import type { DetectionProbeResult, LanguageAlternateLink } from "~/modules/language/types";
import { uniqueBy } from "~/modules/shared/utils";
import { normalizeLocaleCode } from "~/modules/language/normalization/locale-normalizer";

export function detectHreflangAlternates(documentRef: Document): DetectionProbeResult {
  const alternates = uniqueBy(
    Array.from(documentRef.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]'))
      .map((link) => {
        const code = normalizeLocaleCode(link.hreflang.trim());
        const href = link.href.trim();
        if (!code || !href) {
          return null;
        }

        return {
          code,
          href,
        } satisfies LanguageAlternateLink;
      })
      .filter((alternate): alternate is LanguageAlternateLink => Boolean(alternate)),
    (alternate) => `${alternate.code}:${alternate.href}`,
  );

  return {
    detector: "hreflang",
    languages: uniqueBy(alternates, (alternate) => alternate.code).map(
      (alternate) => alternate.code,
    ),
    switchMode: alternates.length > 0 ? "hreflang" : undefined,
    confidence: alternates.length > 0 ? 0.84 : 0,
    metadata: alternates.length > 0 ? { alternates } : undefined,
  };
}
