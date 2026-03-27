import type { DetectionProbeResult } from "~/modules/language/types";
import { normalizeLocaleCode } from "~/modules/language/normalization/locale-normalizer";

export function detectLocaleFromUrl(url: string): DetectionProbeResult {
  const parsedUrl = new URL(url);
  const segments = parsedUrl.pathname.split("/").filter(Boolean);

  const match = segments.findIndex((segment) => Boolean(normalizeLocaleCode(segment)));
  const matchedSegment = match >= 0 ? segments[match] : undefined;
  const normalized = normalizeLocaleCode(matchedSegment);

  return {
    detector: "locale-url",
    languages: normalized ? [normalized] : [],
    switchMode: normalized ? "url-path" : undefined,
    confidence: normalized ? 0.78 : 0,
    metadata:
      normalized && matchedSegment
        ? {
            segmentIndex: match,
            matchedSegment,
            pathname: parsedUrl.pathname,
          }
        : undefined,
  };
}
