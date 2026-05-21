import { MicrosoftTranslator } from "anylang/esm/translators/MicrosoftTranslator";
import type { FetcherOptions, FetcherRequestType } from "anylang/esm/utils/fetcher/types";
import type {
  TranslationPairSupportResult,
  TranslationProviderContext,
} from "~/lib/domains/translation-runtime";
import {
  createAnylangTranslationProvider,
  TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_REGION,
} from "./base";
import { createAnylangFetcher } from "./fetcher";
import { createAnylangSchedulerBatchExecutor } from "./scheduler";

const MICROSOFT_PROVIDER_ID = "microsoft-translator";
const MICROSOFT_DEFAULT_API_HOST = "https://api.cognitive.microsofttranslator.com";
const MICROSOFT_SUPPORTED_LANGUAGES = new Set(MicrosoftTranslator.getSupportedLanguages());

function requireApiKeyRef(context?: TranslationProviderContext): string {
  const apiKeyRef = context?.apiKeyRef?.trim();
  if (!apiKeyRef) {
    throw new Error("Microsoft Translator requires a configured apiKeyRef.");
  }

  return apiKeyRef;
}

function requireRegion(context?: TranslationProviderContext): string {
  const region = context?.region?.trim();
  if (!region) {
    throw new Error("Microsoft Translator requires a configured region.");
  }

  return region;
}

function normalizeMicrosoftBaseUrl(baseUrl?: string): string {
  return baseUrl?.trim().replace(/\/+$/, "") || MICROSOFT_DEFAULT_API_HOST;
}

function createMicrosoftProviderVariant(context?: TranslationProviderContext): string {
  return [
    "http-api",
    `region=${context?.region?.trim() || "unset"}`,
    `base=${normalizeMicrosoftBaseUrl(context?.baseUrl)}`,
  ].join("|");
}

function createMicrosoftHttpApiRequestOverride<T extends FetcherRequestType>(
  url: string,
  options: FetcherOptions<T>,
  resolvedBaseUrl: string,
  apiKeyRef: string,
  region: string,
) {
  const headers = {
    ...options.headers,
  };

  if (url === "https://edge.microsoft.com/translate/auth") {
    return {
      url: `${resolvedBaseUrl}/sts/v1.0/issueToken`,
      init: {
        method: "POST",
        headers: {
          ...headers,
          "Ocp-Apim-Subscription-Key": apiKeyRef,
          "Ocp-Apim-Subscription-Region": region,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: undefined,
      },
      responseType: "text" as T,
    };
  }

  const translatedUrl = new URL(url);
  const pathname = translatedUrl.pathname.replace(/^\/+/, "");
  const search = translatedUrl.search;

  return {
    url: `${resolvedBaseUrl}/${pathname}${search}`,
    init: {
      headers: {
        ...headers,
        "Ocp-Apim-Subscription-Region": region,
      },
    },
    responseType: options.responseType,
  };
}

function resolveMicrosoftPairSupport(
  sourceLanguage: string | undefined,
  targetLanguage: string,
): TranslationPairSupportResult {
  const normalizedSourceLanguage = sourceLanguage?.trim();
  const sourceSupported =
    !normalizedSourceLanguage ||
    normalizedSourceLanguage === "auto" ||
    MICROSOFT_SUPPORTED_LANGUAGES.has(normalizedSourceLanguage);
  const targetSupported = MICROSOFT_SUPPORTED_LANGUAGES.has(targetLanguage);

  if (sourceSupported && targetSupported) {
    return {
      supported: true,
      reason:
        "Microsoft Translator supports this language pair when the configured region and credentials are valid.",
    };
  }

  return {
    supported: false,
    reason: `Microsoft Translator does not advertise support for ${sourceLanguage ?? "auto"} -> ${targetLanguage}.`,
  };
}

export const microsoftTranslationProvider = createAnylangTranslationProvider({
  id: MICROSOFT_PROVIDER_ID,
  label: "Microsoft Translator",
  description:
    "Curated anylang translator backed by the Microsoft Translator Text API over a configured Azure region.",
  transport: "http-api",
  supportedTransports: ["http-api"],
  recommendedTransport: "http-api",
  setupRequirements: [
    {
      id: "microsoft-translator-api-key-ref",
      label: "API key reference",
      description:
        "Provide the Microsoft Translator credential reference used to mint access tokens for Azure translation requests.",
    },
    {
      id: "microsoft-translator-region",
      label: "Azure region",
      description: "Set the Azure Translator region that owns the configured credential.",
    },
  ],
  capabilities: {
    [TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY]: true,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_REGION]: true,
  },
  createTranslator(context) {
    const apiKeyRef = requireApiKeyRef(context);
    const region = requireRegion(context);
    const baseUrl = normalizeMicrosoftBaseUrl(context?.baseUrl);

    return new MicrosoftTranslator({
      tokenLifetime: 5 * 60_000,
      fetcher: createAnylangFetcher({
        transport: "http-api",
        baseUrl,
        resolveHttpApiRequest(url, options, resolvedBaseUrl) {
          return createMicrosoftHttpApiRequestOverride(
            url,
            options,
            resolvedBaseUrl,
            apiKeyRef,
            region,
          );
        },
      }),
    });
  },
  getStatusDetail(context) {
    const region = context?.region?.trim();
    if (!context?.apiKeyRef?.trim()) {
      return "Microsoft Translator requires a configured apiKeyRef before it can execute.";
    }

    if (!region) {
      return "Microsoft Translator requires a configured region before it can execute.";
    }

    return `Microsoft Translator is ready to use http-api transport for region ${region}.`;
  },
  supportsPair: resolveMicrosoftPairSupport,
  translateBatch: createAnylangSchedulerBatchExecutor({
    createProviderVariant(_request, context) {
      return createMicrosoftProviderVariant(context);
    },
  }),
});
