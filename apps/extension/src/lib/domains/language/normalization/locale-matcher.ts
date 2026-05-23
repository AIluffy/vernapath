import {
  LOCALE_LABELS,
  LOCALE_NATIVE_LABELS,
} from "~/lib/domains/language/normalization/locale-map";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { dedupe } from "~/utils";

function getBaseLocale(locale: string | undefined): string | undefined {
  return locale?.split("-")[0];
}

export function areLocalesEquivalent(
  left: string | null | undefined,
  right: string | null | undefined,
): boolean {
  const normalizedLeft = normalizeLocaleCode(left);
  const normalizedRight = normalizeLocaleCode(right);

  if (!normalizedLeft || !normalizedRight) {
    return false;
  }

  if (normalizedLeft === normalizedRight) {
    return true;
  }

  const leftBase = getBaseLocale(normalizedLeft);
  const rightBase = getBaseLocale(normalizedRight);
  if (!leftBase || !rightBase || leftBase !== rightBase) {
    return false;
  }

  return normalizedLeft === leftBase || normalizedRight === rightBase;
}

export function matchLocaleLoose(
  locale: string | null | undefined,
  candidates: string[],
): string | undefined {
  const normalizedLocale = normalizeLocaleCode(locale);
  const normalizedCandidates = dedupe(
    candidates
      .map((candidate) => normalizeLocaleCode(candidate))
      .filter((candidate): candidate is string => Boolean(candidate)),
  );

  if (!normalizedLocale || normalizedCandidates.length === 0) {
    return undefined;
  }

  if (normalizedCandidates.includes(normalizedLocale)) {
    return normalizedLocale;
  }

  const equivalent = normalizedCandidates.find((candidate) =>
    areLocalesEquivalent(candidate, normalizedLocale),
  );
  if (equivalent) {
    return equivalent;
  }

  const normalizedBase = getBaseLocale(normalizedLocale);
  return normalizedCandidates.find((candidate) => getBaseLocale(candidate) === normalizedBase);
}

export function getLocaleLabel(locale: string): string {
  const normalized = normalizeLocaleCode(locale) ?? locale;
  return LOCALE_LABELS[normalized] ?? normalized;
}

export function getLocaleNativeLabel(locale: string): string {
  const normalized = normalizeLocaleCode(locale) ?? locale;
  const predefinedNativeLabel = LOCALE_NATIVE_LABELS[normalized];

  if (predefinedNativeLabel) {
    return predefinedNativeLabel;
  }

  try {
    const displayNames = new Intl.DisplayNames([normalized], {
      type: "language",
    });
    const nativeLabel = displayNames.of(normalized);

    if (nativeLabel && nativeLabel.toLowerCase() !== normalized.toLowerCase()) {
      return nativeLabel;
    }
  } catch (error: unknown) {
    reportSuppressedError("locale-matcher", "Failed to resolve native locale label.", error, {
      locale,
      normalized,
    });
  }

  return getLocaleLabel(normalized);
}
