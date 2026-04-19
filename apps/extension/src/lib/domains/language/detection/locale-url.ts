import type { DetectionProbeResult } from "~/lib/domains/language/types";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";

const GENERIC_HOST_LABELS = new Set([
  "www",
  "m",
  "app",
  "api",
  "blog",
  "docs",
  "help",
  "support",
  "staging",
  "dev",
  "beta",
]);

export function detectLocaleFromUrl(url: string): DetectionProbeResult {
  const parsedUrl = new URL(url);
  const segments = parsedUrl.pathname.split("/").filter(Boolean);

  const segmentIndex = segments.findIndex((segment) => Boolean(normalizeLocaleCode(segment)));
  const matchedSegment = segmentIndex >= 0 ? segments[segmentIndex] : undefined;
  const normalizedSegment = normalizeLocaleCode(matchedSegment);

  if (normalizedSegment) {
    return {
      detector: "locale-url",
      languages: [normalizedSegment],
      switchMode: "url-path",
      confidence: 0.78,
      metadata: {
        segmentIndex,
        matchedSegment,
        pathname: parsedUrl.pathname,
        source: "path",
      },
    };
  }

  const hostLabels = parsedUrl.hostname.split(".").filter(Boolean);
  const subdomainLabels = hostLabels.length > 2 ? hostLabels.slice(0, -2) : [];
  const matchedHostLabel = subdomainLabels.find((label) => {
    if (GENERIC_HOST_LABELS.has(label.toLowerCase())) {
      return false;
    }

    return Boolean(normalizeLocaleCode(label));
  });
  const normalizedHost = normalizeLocaleCode(matchedHostLabel);

  return {
    detector: "locale-url",
    languages: normalizedHost ? [normalizedHost] : [],
    switchMode: normalizedHost ? "url-path" : undefined,
    confidence: normalizedHost ? 0.72 : 0,
    metadata:
      normalizedHost && matchedHostLabel
        ? {
            matchedHostLabel,
            hostname: parsedUrl.hostname,
            source: "host",
          }
        : undefined,
  };
}
