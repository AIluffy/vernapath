import type { DetectionProbeResult } from "~/lib/domains/language/types";
import type { SiteLanguageRecipe } from "~/lib/domains/language/recipe-types";
import { uniqueBy } from "~/utils";
import { detectDomLanguageMenu } from "./detection/dom-language-menu";
import { detectHtmlLang } from "./detection/html-lang";
import { detectHreflangAlternates } from "./detection/hreflang";
import { detectLocaleFromQuery } from "./detection/locale-query";
import { detectLocaleFromUrl } from "./detection/locale-url";
import { detectTextSampleLanguage } from "./detection/text-sampling";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";

export function hasActionableLanguages(probe: DetectionProbeResult): boolean {
  return (
    probe.languages.length > 0 && probe.switchMode !== undefined && probe.switchMode !== "unknown"
  );
}

export function normalizeProbeLanguages(probe: DetectionProbeResult): DetectionProbeResult {
  return {
    ...probe,
    languages: uniqueBy(
      probe.languages
        .map((language) => normalizeLocaleCode(language))
        .filter((language): language is string => Boolean(language)),
      (language) => language,
    ),
  };
}

export function collectDetectionProbes(
  url: string,
  documentRef: Document,
  cachedRecipe?: SiteLanguageRecipe | null,
): DetectionProbeResult[] {
  return [
    detectHtmlLang(documentRef.documentElement),
    detectHreflangAlternates(documentRef),
    detectLocaleFromUrl(url),
    detectLocaleFromQuery(url),
    detectDomLanguageMenu(documentRef, cachedRecipe),
    detectTextSampleLanguage(documentRef),
  ].map(normalizeProbeLanguages);
}
