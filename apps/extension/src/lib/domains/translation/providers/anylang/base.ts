import type { TranslatorInstanceMembers } from "anylang/esm/translators/Translator";
import {
  createTranslationProviderMeta,
  createTranslationProviderStatus,
  type TranslationBatchRequest,
  type TranslationPairSupportResult,
  type TranslationProvider,
  type TranslationProviderCapabilityMap,
  type TranslationProviderContext,
  type TranslationProviderMeta,
  type TranslationProviderSetupRequirement,
  type TranslationTextRequest,
  type TranslationTransport,
} from "~/lib/domains/translation-runtime";

export const ANYLANG_PROVIDER_FAMILY = "anylang";
export const TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED = "defaultEnabled";
export const TRANSLATION_PROVIDER_CAPABILITY_EXPERIMENTAL = "experimental";
export const TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL =
  "requiresConfiguredBaseUrl";
export const TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT =
  "requiresExplicitEnablement";
export const TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY = "requiresApiKey";
export const TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_REGION = "requiresRegion";
export const TRANSLATION_PROVIDER_CAPABILITY_USE_HTTP_API_WITH_BASE_URL = "useHttpApiWithBaseUrl";

type AnylangBatchExecutor = (
  translator: TranslatorInstanceMembers,
  request: TranslationBatchRequest,
  context?: TranslationProviderContext,
) => Promise<string[]>;

interface CreateAnylangTranslationProviderInput {
  id: string;
  label: string;
  description: string;
  transport: TranslationTransport;
  supportedTransports?: TranslationTransport[];
  recommendedTransport?: TranslationTransport;
  setupRequirements?: TranslationProviderSetupRequirement[];
  supportedLanguagePairs?: TranslationProviderMeta["supportedLanguagePairs"];
  capabilities?: TranslationProviderCapabilityMap;
  resolveTransport?: (context?: TranslationProviderContext) => TranslationTransport;
  createTranslator: (context?: TranslationProviderContext) => TranslatorInstanceMembers;
  getStatusDetail?: (context?: TranslationProviderContext) => string;
  supportsPair?: (
    sourceLanguage: string | undefined,
    targetLanguage: string,
    context?: TranslationProviderContext,
  ) => Promise<TranslationPairSupportResult> | TranslationPairSupportResult;
  translateBatch?: AnylangBatchExecutor;
}

function normalizeTransportList(
  transport: TranslationTransport,
  supportedTransports?: TranslationTransport[],
): TranslationTransport[] {
  const transports = [...(supportedTransports ?? []), transport];
  return transports.filter(
    (candidate, index, collection) => collection.indexOf(candidate) === index,
  );
}

function createAnylangCapabilities(
  capabilities?: TranslationProviderCapabilityMap,
): TranslationProviderCapabilityMap {
  return {
    providerFamily: ANYLANG_PROVIDER_FAMILY,
    [TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED]:
      capabilities?.[TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED] ?? true,
    [TRANSLATION_PROVIDER_CAPABILITY_EXPERIMENTAL]:
      capabilities?.[TRANSLATION_PROVIDER_CAPABILITY_EXPERIMENTAL] ?? false,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL]:
      capabilities?.[TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL] ?? false,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]:
      capabilities?.[TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT] ?? false,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY]:
      capabilities?.[TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY] ?? false,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_REGION]:
      capabilities?.[TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_REGION] ?? false,
    [TRANSLATION_PROVIDER_CAPABILITY_USE_HTTP_API_WITH_BASE_URL]:
      capabilities?.[TRANSLATION_PROVIDER_CAPABILITY_USE_HTTP_API_WITH_BASE_URL] ?? false,
    ...capabilities,
  };
}

function normalizeSourceLanguage(sourceLanguage: string | undefined): string {
  return sourceLanguage?.trim() || "auto";
}

function normalizeTranslatedBatch(
  texts: string[],
  translatedTexts: Array<string | null>,
): string[] {
  return texts.map((text, index) => translatedTexts[index] ?? text);
}

export function isAnylangProviderMeta(meta: TranslationProviderMeta): boolean {
  return meta.capabilities?.providerFamily === ANYLANG_PROVIDER_FAMILY;
}

export function hasConfiguredBaseUrl(context?: TranslationProviderContext): boolean {
  return Boolean(context?.baseUrl?.trim());
}

export function resolveAnylangTransport(
  meta: TranslationProviderMeta,
  context?: TranslationProviderContext,
): TranslationTransport {
  if (context?.transport && meta.supportedTransports?.includes(context.transport)) {
    return context.transport;
  }

  if (
    getTranslationProviderBooleanCapability(
      meta,
      TRANSLATION_PROVIDER_CAPABILITY_USE_HTTP_API_WITH_BASE_URL,
      false,
    ) &&
    meta.supportedTransports?.includes("http-api") &&
    hasConfiguredBaseUrl(context)
  ) {
    return "http-api";
  }

  return meta.transport;
}

export function getTranslationProviderBooleanCapability(
  meta: TranslationProviderMeta,
  capability: string,
  fallback = false,
): boolean {
  const value = meta.capabilities?.[capability];
  return typeof value === "boolean" ? value : fallback;
}

function hasConfiguredContextValue(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

function getMissingRequiredContextDetail(
  meta: TranslationProviderMeta,
  context?: TranslationProviderContext,
): string | undefined {
  if (
    getTranslationProviderBooleanCapability(
      meta,
      TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY,
      false,
    ) &&
    !hasConfiguredContextValue(context?.apiKeyRef)
  ) {
    return `${meta.label} requires a configured apiKeyRef before it can execute.`;
  }

  if (
    getTranslationProviderBooleanCapability(
      meta,
      TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_REGION,
      false,
    ) &&
    !hasConfiguredContextValue(context?.region)
  ) {
    return `${meta.label} requires a configured region before it can execute.`;
  }

  return undefined;
}

export function createAnylangTranslationProvider(
  input: CreateAnylangTranslationProviderInput,
): TranslationProvider {
  const meta = createTranslationProviderMeta({
    id: input.id,
    label: input.label,
    description: input.description,
    transport: input.transport,
    supportedTransports: normalizeTransportList(input.transport, input.supportedTransports),
    recommendedTransport: input.recommendedTransport,
    setupRequirements: input.setupRequirements,
    supportedLanguagePairs: input.supportedLanguagePairs,
    capabilities: createAnylangCapabilities(input.capabilities),
  });

  return {
    id: meta.id,
    meta,
    async getStatus(context) {
      const transport = input.resolveTransport?.(context) ?? resolveAnylangTransport(meta, context);
      if (context?.enabled === false) {
        return createTranslationProviderStatus(meta, {
          state: "disabled",
          available: false,
          detail: `${meta.label} is disabled by current provider policy.`,
        });
      }

      const missingRequiredContextDetail = getMissingRequiredContextDetail(meta, context);
      if (missingRequiredContextDetail) {
        return createTranslationProviderStatus(meta, {
          state: "unavailable",
          available: false,
          detail: missingRequiredContextDetail,
        });
      }

      return createTranslationProviderStatus(meta, {
        state: "ready",
        available: true,
        detail:
          input.getStatusDetail?.(context) ?? `${meta.label} is ready for ${transport} execution.`,
      });
    },
    supportsPair(sourceLanguage, targetLanguage, context) {
      return (
        input.supportsPair?.(sourceLanguage, targetLanguage, context) ?? {
          supported: true,
          reason: `${meta.label} is treated as broadly capable when its setup requirements are met.`,
        }
      );
    },
    async translate(request: TranslationTextRequest, context?: TranslationProviderContext) {
      const translator = input.createTranslator(context);
      return translator.translate(
        request.text,
        normalizeSourceLanguage(request.sourceLanguage),
        request.targetLanguage,
      );
    },
    async translateBatch(request: TranslationBatchRequest, context?: TranslationProviderContext) {
      const translator = input.createTranslator(context);
      if (input.translateBatch) {
        return input.translateBatch(translator, request, context);
      }

      const translatedTexts = await translator.translateBatch(
        request.texts,
        normalizeSourceLanguage(request.sourceLanguage),
        request.targetLanguage,
      );
      return normalizeTranslatedBatch(request.texts, translatedTexts);
    },
  };
}
