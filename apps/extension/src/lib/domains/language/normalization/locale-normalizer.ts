import {
  CANONICAL_LOCALE_CODES,
  LOCALE_ALIAS_MAP,
} from "~/lib/domains/language/normalization/locale-map";
import { reportSuppressedError } from "~/lib/support/shared/errors";

const SUPPORTED_LOCALE_CODES = new Set(CANONICAL_LOCALE_CODES);
const BCP47_LOCALE_PATTERN =
  /^[a-z]{2,3}(?:-[a-z]{4})?(?:-(?:[a-z]{2}|\d{3}))?(?:-(?:[a-z0-9]{5,8}|\d[a-z0-9]{3}))*$/i;

function formatLocaleSegment(segment: string, index: number): string {
  if (index === 0) {
    return segment.toLowerCase();
  }

  if (segment.length === 4) {
    return `${segment[0]?.toUpperCase() ?? ""}${segment.slice(1).toLowerCase()}`;
  }

  return segment.toUpperCase();
}

function isRecognizedLanguageSubtag(language: string): boolean {
  if (SUPPORTED_LOCALE_CODES.has(language)) {
    return true;
  }

  try {
    const displayNames = new Intl.DisplayNames(["en"], {
      type: "language",
    });
    const label = displayNames.of(language);

    return Boolean(label && label.toLowerCase() !== language.toLowerCase());
  } catch (error: unknown) {
    reportSuppressedError("locale-normalizer", "Failed to recognize language subtag.", error, {
      language,
    });
    return false;
  }
}

function normalizeRecognizedBcp47Locale(locale: string): string | undefined {
  if (!BCP47_LOCALE_PATTERN.test(locale)) {
    return undefined;
  }

  const language = locale.split("-")[0];
  if (!language || !isRecognizedLanguageSubtag(language)) {
    return undefined;
  }

  return locale;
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

  const aliasedFormatted = LOCALE_ALIAS_MAP[formatted.toLowerCase()];
  if (aliasedFormatted) {
    return aliasedFormatted;
  }

  if (SUPPORTED_LOCALE_CODES.has(formatted)) {
    return formatted;
  }

  return normalizeRecognizedBcp47Locale(formatted);
}
