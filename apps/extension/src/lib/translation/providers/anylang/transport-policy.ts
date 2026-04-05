import type {
  TranslationProviderContext,
  TranslationProviderMeta,
  TranslationTransport,
} from "../../../../../../../packages/translation-runtime/src/index.js";
import {
  getTranslationProviderBooleanCapability,
  isAnylangProviderMeta,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL,
} from "./base";

export interface TranslationTransportPolicyResult {
  allowed: boolean;
  transport: TranslationTransport;
  reasonCode?: "blocked-by-transport" | "setup-required";
  reason?: string;
}

interface ResolveAnylangTransportPolicyInput {
  meta: TranslationProviderMeta;
  context: TranslationProviderContext;
}

function needsConfiguredBaseUrl(meta: TranslationProviderMeta): boolean {
  return (
    meta.transport === "http-api" ||
    getTranslationProviderBooleanCapability(
      meta,
      TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL,
      false,
    )
  );
}

export function resolveAnylangTransportPolicy(
  input: ResolveAnylangTransportPolicyInput,
): TranslationTransportPolicyResult {
  const { meta, context } = input;

  if (!isAnylangProviderMeta(meta)) {
    return {
      allowed: true,
      transport: meta.transport,
    };
  }

  if (needsConfiguredBaseUrl(meta) && !context.baseUrl?.trim()) {
    return {
      allowed: false,
      transport: meta.transport,
      reasonCode: "setup-required",
      reason: `${meta.label} requires configured http-api base URL.`,
    };
  }

  if (meta.transport === "browser-direct" && context.allowBrowserRuntimeTranslation === false) {
    return {
      allowed: false,
      transport: meta.transport,
      reasonCode: "blocked-by-transport",
      reason: `${meta.label} browser-direct transport is not allowed for this request.`,
    };
  }

  return {
    allowed: true,
    transport: meta.transport,
  };
}
