import { GoogleTranslatorTokenFree } from "anylang/esm/translators/GoogleTranslator";
import { MicrosoftTranslator } from "anylang/esm/translators/MicrosoftTranslator";
import { TartuNLPTranslator } from "anylang/esm/translators/TartuNLPTranslator";
import type {
  TranslatorConstructor,
  TranslatorInstanceMembers,
} from "anylang/esm/translators/Translator";
import { matchLocaleLoose } from "~/lib/domains/language/normalization/locale-matcher";
import type {
  TranslationPairSupportResult,
  TranslationProvider,
} from "~/lib/domains/translation-runtime";
import {
  createAnylangTranslationProvider,
  TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED,
  TRANSLATION_PROVIDER_CAPABILITY_EXPERIMENTAL,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT,
} from "./base";
import { createAnylangFetcher } from "./fetcher";

interface CreateFreeAnylangProviderInput {
  id: string;
  label: string;
  description: string;
  translator: TranslatorConstructor;
  statusDetail: string;
  languageCoverageDetail?: string;
}

type LanguageRole = "source" | "target";

function normalizeSourceLanguage(sourceLanguage: string | undefined): string {
  return sourceLanguage?.trim() || "auto";
}

function getUnsupportedPairReason(
  input: CreateFreeAnylangProviderInput,
  sourceLanguage: string,
  targetLanguage: string,
): string {
  const coverageDetail = input.languageCoverageDetail
    ? ` ${input.label} supports only ${input.languageCoverageDetail}.`
    : "";
  return `${input.label} does not advertise support for ${sourceLanguage} -> ${targetLanguage}.${coverageDetail}`;
}

function resolveFreeAnylangPairSupport(
  input: CreateFreeAnylangProviderInput,
  sourceLanguage: string | undefined,
  targetLanguage: string,
): TranslationPairSupportResult {
  const supportedLanguages = input.translator.getSupportedLanguages();
  const normalizedSourceLanguage = normalizeSourceLanguage(sourceLanguage);

  if (normalizedSourceLanguage === "auto" && !input.translator.isSupportedAutoFrom()) {
    const coverageDetail = input.languageCoverageDetail
      ? ` Supported languages: ${input.languageCoverageDetail}.`
      : "";
    return {
      supported: false,
      reason: `${input.label} requires an explicit source language and cannot translate from auto.${coverageDetail}`,
    };
  }

  const sourceSupported =
    normalizedSourceLanguage === "auto" ||
    Boolean(matchLocaleLoose(normalizedSourceLanguage, supportedLanguages));
  const targetSupported = Boolean(matchLocaleLoose(targetLanguage, supportedLanguages));

  if (sourceSupported && targetSupported) {
    return {
      supported: true,
      reason: `${input.label} supports this language pair through anylang free public translation.`,
    };
  }

  return {
    supported: false,
    reason: getUnsupportedPairReason(input, normalizedSourceLanguage, targetLanguage),
  };
}

function resolveTranslatorLanguageCode(
  input: CreateFreeAnylangProviderInput,
  language: string,
  role: LanguageRole,
): string {
  const normalizedLanguage = language.trim() || "auto";

  if (role === "source" && normalizedLanguage === "auto") {
    if (input.translator.isSupportedAutoFrom()) {
      return "auto";
    }

    throw new TypeError(`${input.label} requires an explicit source language.`);
  }

  const matchedLanguage = matchLocaleLoose(
    normalizedLanguage,
    input.translator.getSupportedLanguages(),
  );
  if (matchedLanguage) {
    return matchedLanguage;
  }

  throw new TypeError(
    `${input.label} does not advertise support for ${role} language ${language}.`,
  );
}

function createLanguageNormalizingTranslator(
  input: CreateFreeAnylangProviderInput,
  translator: TranslatorInstanceMembers,
): TranslatorInstanceMembers {
  return {
    checkDirection(sourceLanguage, targetLanguage) {
      const normalizedSourceLanguage = resolveTranslatorLanguageCode(
        input,
        sourceLanguage,
        "source",
      );
      const normalizedTargetLanguage = resolveTranslatorLanguageCode(
        input,
        targetLanguage,
        "target",
      );

      return (
        translator.checkDirection?.(normalizedSourceLanguage, normalizedTargetLanguage) ?? true
      );
    },
    checkLimitExceeding: translator.checkLimitExceeding.bind(translator),
    getLengthLimit: translator.getLengthLimit.bind(translator),
    getRequestsTimeout: translator.getRequestsTimeout.bind(translator),
    async translate(text, sourceLanguage, targetLanguage) {
      try {
        return await translator.translate(
          text,
          resolveTranslatorLanguageCode(input, sourceLanguage, "source"),
          resolveTranslatorLanguageCode(input, targetLanguage, "target"),
        );
      } catch (error: unknown) {
        throw error instanceof Error ? error : new Error(String(error));
      }
    },
    async translateBatch(texts, sourceLanguage, targetLanguage) {
      try {
        return await translator.translateBatch(
          texts,
          resolveTranslatorLanguageCode(input, sourceLanguage, "source"),
          resolveTranslatorLanguageCode(input, targetLanguage, "target"),
        );
      } catch (error: unknown) {
        throw error instanceof Error ? error : new Error(String(error));
      }
    },
  };
}

function createFreeAnylangProvider(input: CreateFreeAnylangProviderInput): TranslationProvider {
  return createAnylangTranslationProvider({
    id: input.id,
    label: input.label,
    description: input.description,
    transport: "browser-direct",
    supportedTransports: ["browser-direct"],
    recommendedTransport: "browser-direct",
    capabilities: {
      [TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
      [TRANSLATION_PROVIDER_CAPABILITY_EXPERIMENTAL]: true,
      [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
      freeService: true,
      publicEndpoint: true,
    },
    createTranslator(): TranslatorInstanceMembers {
      const fetcher = createAnylangFetcher({
        transport: "browser-direct",
      });
      const translator = new input.translator({
        fetcher,
      });

      return createLanguageNormalizingTranslator(input, translator);
    },
    getStatusDetail() {
      return input.statusDetail;
    },
    async supportsPair(sourceLanguage, targetLanguage) {
      return resolveFreeAnylangPairSupport(input, sourceLanguage, targetLanguage);
    },
  });
}

export const googleTranslateFreeTranslationProvider = createFreeAnylangProvider({
  id: "google-translate-free",
  label: "Google Translate Free",
  description:
    "No-key anylang translator backed by Google Translate's token-free public endpoint. Marked experimental because public endpoint behavior and limits can change.",
  translator: GoogleTranslatorTokenFree,
  statusDetail:
    "Google Translate free public endpoint is ready. Requests leave the browser and may be rate-limited or blocked by the public service.",
});

export const microsoftEdgeFreeTranslationProvider = createFreeAnylangProvider({
  id: "microsoft-edge-free",
  label: "Microsoft Edge Free",
  description:
    "No-key anylang translator backed by the Microsoft Edge free public translation endpoint, distinct from the Azure-key Microsoft Translator API provider.",
  translator: MicrosoftTranslator,
  statusDetail:
    "Microsoft Edge free public translation endpoint is ready. Requests leave the browser and may be rate-limited by the public service.",
});

export const tartuNlpTranslationProvider = createFreeAnylangProvider({
  id: "tartu-nlp",
  label: "TartuNLP",
  description:
    "No-key anylang translator backed by the TartuNLP public endpoint. Language coverage is narrow and the service has strict rate limits.",
  translator: TartuNLPTranslator,
  statusDetail:
    "TartuNLP public endpoint is ready. Requests leave the browser, language coverage is limited, and strict rate limits may apply.",
  languageCoverageDetail: "en, et, de, lt, lv, fi, ru, no, hu, se",
});

export const FREE_ANYLANG_TRANSLATION_PROVIDERS: readonly TranslationProvider[] = [
  googleTranslateFreeTranslationProvider,
  microsoftEdgeFreeTranslationProvider,
  tartuNlpTranslationProvider,
] as const;
