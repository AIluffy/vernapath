import { LOCALE_ALIAS_MAP } from "~/lib/domains/language/normalization/locale-map";

function formatLocaleSegment(segment: string, index: number): string {
  if (index === 0) {
    return segment.toLowerCase();
  }

  if (segment.length === 4) {
    return `${segment[0]?.toUpperCase() ?? ""}${segment.slice(1).toLowerCase()}`;
  }

  return segment.toUpperCase();
}

export function normalizeLocaleCode(locale: string | null | undefined): string | undefined {
  const trimmed = locale?.trim();
  if (!trimmed) {
    return undefined;
  }

  const normalizedKey = trimmed.replace(/_/g, "-").toLowerCase();
  const aliased = LOCALE_ALIAS_MAP[normalizedKey];
  if (aliased) {
    return aliased;
  }

  const formatted = trimmed
    .replace(/_/g, "-")
    .split("-")
    .filter(Boolean)
    .map(formatLocaleSegment)
    .join("-");

  return LOCALE_ALIAS_MAP[formatted.toLowerCase()] ?? (formatted || undefined);
}
