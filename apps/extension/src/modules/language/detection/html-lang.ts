import type { DetectionProbeResult } from "~/modules/language/types";
import { normalizeLocaleCode } from "~/modules/language/normalization/locale-normalizer";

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
