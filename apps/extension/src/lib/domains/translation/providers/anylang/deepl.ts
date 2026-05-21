import { DeepLTranslator } from "anylang/esm/translators/DeepLTranslator";
import type {
  TranslationPairSupportResult,
  TranslationProviderContext,
} from "~/lib/domains/translation-runtime";
import {
  createAnylangTranslationProvider,
  TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT,
} from "./base";
import { createAnylangFetcher } from "./fetcher";
import { createAnylangSchedulerBatchExecutor } from "./scheduler";

const DEEPL_PROVIDER_ID = "deepl";
const DEEPL_SUPPORTED_LANGUAGES = new Set(DeepLTranslator.getSupportedLanguages());

function requireApiKeyRef(context?: TranslationProviderContext): string {
  const apiKeyRef = context?.apiKeyRef?.trim();
  if (!apiKeyRef) {
    throw new Error("DeepL requires a configured apiKeyRef.");
  }

  return apiKeyRef;
}

function normalizeDeepLBaseUrl(baseUrl?: string, apiKeyRef?: string): string | undefined {
  const normalizedBaseUrl = baseUrl?.trim().replace(/\/+$/, "");
  if (normalizedBaseUrl) {
    return normalizedBaseUrl;
  }

  if (!apiKeyRef?.trim()) {
    return undefined;
  }

  return apiKeyRef.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
}

function createDeepLProviderVariant(context?: TranslationProviderContext): string {
  return [
    "http-api",
    `base=${normalizeDeepLBaseUrl(context?.baseUrl, context?.apiKeyRef) || "unset"}`,
  ].join("|");
}

function resolveDeepLPairSupport(
  sourceLanguage: string | undefined,
  targetLanguage: string,
): TranslationPairSupportResult {
  const normalizedSourceLanguage = sourceLanguage?.trim();
  const sourceSupported =
    !normalizedSourceLanguage ||
    normalizedSourceLanguage === "auto" ||
    DEEPL_SUPPORTED_LANGUAGES.has(normalizedSourceLanguage);
  const targetSupported = DEEPL_SUPPORTED_LANGUAGES.has(targetLanguage);

  if (sourceSupported && targetSupported) {
    return {
      supported: true,
      reason: "DeepL supports this language pair when the configured credential is valid.",
    };
  }

  return {
    supported: false,
    reason: `DeepL does not advertise support for ${sourceLanguage ?? "auto"} -> ${targetLanguage}.`,
  };
}

export const deeplTranslationProvider = createAnylangTranslationProvider({
  id: DEEPL_PROVIDER_ID,
  label: "DeepL",
  description:
    "Curated anylang translator backed by the DeepL translation API with optional custom base URL routing.",
  transport: "http-api",
  supportedTransports: ["http-api"],
  recommendedTransport: "http-api",
  setupRequirements: [
    {
      id: "deepl-api-key-ref",
      label: "API key reference",
      description:
        "Provide the DeepL API credential reference used for authenticated translation calls.",
    },
    {
      id: "deepl-base-url",
      label: "Optional DeepL base URL",
      description:
        "Leave empty to use the standard DeepL host inferred from the API key, or set a compatible gateway URL.",
      required: false,
    },
  ],
  capabilities: {
    [TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY]: true,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
  },
  createTranslator(context) {
    const apiKeyRef = requireApiKeyRef(context);
    const baseUrl = normalizeDeepLBaseUrl(context?.baseUrl, apiKeyRef);

    return new DeepLTranslator({
      apiKey: apiKeyRef,
      apiHost: baseUrl ? `${baseUrl}/v2/translate` : undefined,
      fetcher: createAnylangFetcher({
        transport: "http-api",
        baseUrl: baseUrl ?? "https://api.deepl.com",
        resolveHttpApiRequest(url, options, resolvedBaseUrl) {
          const requestUrl = new URL(url);
          const pathname = requestUrl.pathname.replace(/^\/+/, "");
          const search = requestUrl.search;

          return {
            url: `${resolvedBaseUrl}/${pathname}${search}`,
            responseType: options.responseType,
          };
        },
      }),
    });
  },
  getStatusDetail(context) {
    if (!context?.apiKeyRef?.trim()) {
      return "DeepL requires a configured apiKeyRef before it can execute.";
    }

    const baseUrl = normalizeDeepLBaseUrl(context?.baseUrl, context.apiKeyRef);
    return baseUrl
      ? `DeepL is ready to use http-api transport via ${baseUrl}.`
      : "DeepL is ready to use the default http-api endpoint inferred from the configured credential.";
  },
  supportsPair: resolveDeepLPairSupport,
  translateBatch: createAnylangSchedulerBatchExecutor({
    createProviderVariant(_request, context) {
      return createDeepLProviderVariant(context);
    },
  }),
});
