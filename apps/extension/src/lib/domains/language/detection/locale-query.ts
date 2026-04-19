import type { DetectionProbeResult } from "~/lib/domains/language/types";
import { QUERY_LANGUAGE_KEYS } from "~/lib/domains/language/normalization/locale-map";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";

export function detectLocaleFromQuery(url: string): DetectionProbeResult {
  const params = new URL(url).searchParams;

  for (const key of QUERY_LANGUAGE_KEYS) {
    const rawValue = params.get(key)?.trim();
    const normalized = normalizeLocaleCode(rawValue);
    if (!normalized || !rawValue) {
      continue;
    }

    return {
      detector: "locale-query",
      languages: [normalized],
      switchMode: "query-param",
      confidence: 0.72,
      metadata: {
        queryKey: key,
        rawValue,
      },
    };
  }

  return {
    detector: "locale-query",
    languages: [],
    confidence: 0,
  };
}
