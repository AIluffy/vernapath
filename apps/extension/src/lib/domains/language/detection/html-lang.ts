import type { DetectionProbeResult } from "~/lib/domains/language/types";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";

export function detectHtmlLang(element: Element | null | undefined): DetectionProbeResult {
  const rawLang = element?.getAttribute("lang")?.trim();
  const normalized = normalizeLocaleCode(rawLang);

  return {
    detector: "html-lang",
    languages: normalized ? [normalized] : [],
    confidence: normalized ? 0.92 : 0,
    metadata: rawLang ? { rawLang } : undefined,
  };
}
