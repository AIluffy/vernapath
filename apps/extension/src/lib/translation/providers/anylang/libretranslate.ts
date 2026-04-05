import { LibreTranslateTranslator } from "anylang/esm/translators/unstable";
import type { TranslationPairSupportResult } from "../../../../../../../packages/translation-runtime/src/index.js";
import {
  createAnylangTranslationProvider,
  hasConfiguredBaseUrl,
  TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT,
  TRANSLATION_PROVIDER_CAPABILITY_USE_HTTP_API_WITH_BASE_URL,
} from "./base";
import { createAnylangFetcher } from "./fetcher";
import { createAnylangSchedulerBatchExecutor } from "./scheduler";

const LIBRETRANSLATE_PROVIDER_ID = "libretranslate";
const LIBRETRANSLATE_DEFAULT_API_HOST = "https://translate.terraprint.co/translate";
const LIBRETRANSLATE_SUPPORTED_LANGUAGES = new Set(
  LibreTranslateTranslator.getSupportedLanguages(),
);

function normalizeLibreTranslateApiHost(baseUrl?: string): string {
  const normalizedBaseUrl = baseUrl?.trim().replace(/\/+$/, "");
  if (!normalizedBaseUrl) {
    return LIBRETRANSLATE_DEFAULT_API_HOST;
  }

  return normalizedBaseUrl.endsWith("/translate")
    ? normalizedBaseUrl
    : `${normalizedBaseUrl}/translate`;
}

function createLibreTranslateProviderVariant(baseUrl?: string): string {
  const transport = baseUrl?.trim() ? "http-api" : "browser-direct";
  const apiHost = normalizeLibreTranslateApiHost(baseUrl);
  return [transport, `base=${apiHost}`].join("|");
}

function resolveLibreTranslatePairSupport(
  sourceLanguage: string | undefined,
  targetLanguage: string,
): TranslationPairSupportResult {
  const normalizedSourceLanguage = sourceLanguage?.trim();
  const sourceSupported =
    !normalizedSourceLanguage ||
    normalizedSourceLanguage === "auto" ||
    LIBRETRANSLATE_SUPPORTED_LANGUAGES.has(normalizedSourceLanguage);
  const targetSupported = LIBRETRANSLATE_SUPPORTED_LANGUAGES.has(targetLanguage);

  if (sourceSupported && targetSupported) {
    return {
      supported: true,
      reason: "LibreTranslate supports this language pair when a reachable instance is available.",
    };
  }

  return {
    supported: false,
    reason: `LibreTranslate does not advertise support for ${sourceLanguage ?? "auto"} -> ${targetLanguage}.`,
  };
}

export const libretranslateTranslationProvider = createAnylangTranslationProvider({
  id: LIBRETRANSLATE_PROVIDER_ID,
  label: "LibreTranslate",
  description:
    "Curated classic translator adapter that can call a public LibreTranslate instance directly or a configured endpoint.",
  transport: "browser-direct",
  supportedTransports: ["browser-direct", "http-api"],
  recommendedTransport: "http-api",
  setupRequirements: [
    {
      id: "libretranslate-enable",
      label: "Explicit provider enablement",
      description:
        "LibreTranslate stays off by default until you explicitly allow remote fallback providers.",
    },
    {
      id: "libretranslate-endpoint",
      label: "LibreTranslate endpoint or gateway",
      description:
        "Browser-direct can use a public instance when CORS/CSP allows it. Configure a base URL when direct browser access is blocked.",
      required: false,
    },
  ],
  capabilities: {
    [TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
    [TRANSLATION_PROVIDER_CAPABILITY_USE_HTTP_API_WITH_BASE_URL]: true,
  },
  createTranslator(context) {
    const apiHost = normalizeLibreTranslateApiHost(context?.baseUrl);
    const transport = hasConfiguredBaseUrl(context) ? "http-api" : "browser-direct";

    return new LibreTranslateTranslator({
      apiHost,
      fetcher: createAnylangFetcher({
        transport,
        baseUrl: context?.baseUrl,
      }),
    });
  },
  getStatusDetail(context) {
    const transport = hasConfiguredBaseUrl(context) ? "http-api" : "browser-direct";
    if (transport === "http-api") {
      return "LibreTranslate is ready to use the configured endpoint through http-api transport.";
    }

    return "LibreTranslate is ready for browser-direct transport when the chosen instance allows CORS/CSP access.";
  },
  supportsPair: resolveLibreTranslatePairSupport,
  translateBatch: createAnylangSchedulerBatchExecutor({
    createProviderVariant(_request, context) {
      return createLibreTranslateProviderVariant(context?.baseUrl);
    },
  }),
});
