import { matchLocaleLoose } from "~/lib/domains/language/normalization/locale-matcher";
import type { TranslationPairSupportResult } from "~/lib/domains/translation-runtime";
import type { TranslationProviderId } from "./base";

export const TARTU_NLP_PROVIDER_ID: TranslationProviderId = "tartu-nlp";

export const TARTU_NLP_SUPPORTED_LANGUAGES = [
  "en",
  "et",
  "de",
  "lt",
  "lv",
  "fi",
  "ru",
  "no",
  "hu",
  "se",
] as const;

export const TARTU_NLP_SUPPORTED_LANGUAGE_LABEL = TARTU_NLP_SUPPORTED_LANGUAGES.join(", ");

function isTartuNlpLanguageSupported(language: string | undefined): boolean {
  return Boolean(matchLocaleLoose(language, [...TARTU_NLP_SUPPORTED_LANGUAGES]));
}

export function resolveTartuNlpPairSupport(
  sourceLanguage: string | undefined,
  targetLanguage: string | undefined,
): TranslationPairSupportResult | null {
  const normalizedSourceLanguage = sourceLanguage?.trim() || "auto";
  const normalizedTargetLanguage = targetLanguage?.trim();
  if (!normalizedTargetLanguage) {
    return null;
  }

  const pairLabel = `${normalizedSourceLanguage} -> ${normalizedTargetLanguage}`;
  const supportedDetail = `It supports only ${TARTU_NLP_SUPPORTED_LANGUAGE_LABEL} and requires a detected source language.`;

  if (
    normalizedSourceLanguage === "auto" ||
    !isTartuNlpLanguageSupported(normalizedSourceLanguage) ||
    !isTartuNlpLanguageSupported(normalizedTargetLanguage)
  ) {
    return {
      supported: false,
      reason: `TartuNLP cannot translate ${pairLabel}. ${supportedDetail}`,
    };
  }

  return {
    supported: true,
    reason: `TartuNLP can translate ${pairLabel}.`,
  };
}
