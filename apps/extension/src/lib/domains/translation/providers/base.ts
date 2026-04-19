import type { AiProviderState } from "~/lib/domains/ai/types";
import { toExecutionProviderStatusFromAiState } from "~/lib/support/execution-providers/catalog";
import {
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "~/lib/support/execution-providers/dispatcher";
import {
  getExecutionProviderById,
  getRegisteredExecutionProviders,
  hasExecutionCapability,
  normalizeExecutionProviderId,
} from "~/lib/support/execution-providers/registry";
import {
  inferTranslationProviderDefinition,
  providerSupportsConfigField,
} from "~/lib/domains/translation/provider-definitions";
import type {
  ExecutionProvider,
  ExecutionProviderContext,
  ExecutionProviderId,
  ExecutionProviderKind,
  ExecutionProviderStatus,
} from "~/lib/support/execution-providers/types";
import {
  isAnylangProviderMeta,
  resolveAnylangTransport,
} from "~/lib/domains/translation/providers/anylang/base";
import type {
  TranslationBatchRequest,
  TranslationLanguagePair,
  TranslationPairSupportResult,
  TranslationTaskKind,
  TranslationTransport,
} from "~/lib/domains/translation-runtime/index.js";

export type ProviderState = ExecutionProviderStatus["state"];
export type TranslationProviderId = ExecutionProviderId;
export type TranslationProviderKind = ExecutionProviderKind;
export type TranslationProviderStatus = ExecutionProviderStatus;
export type ProviderPairSupportResult = TranslationPairSupportResult;
export type TranslationProviderContext = ExecutionProviderContext;
export type ExtensionTranslationProvider = ExecutionProvider;
export type { TranslationTransport };
export type TranslationRouteAttemptStage = "route" | "fallback";
export type TranslationRouteAttemptReasonCode =
  | "disabled"
  | "blocked-by-mode"
  | "blocked-by-policy"
  | "blocked-by-transport"
  | "not-ready"
  | "setup-required"
  | "pair-unsupported"
  | "selected"
  | "failed"
  | "fallback-selected";

function isTranslationProvider(provider: ExecutionProvider): boolean {
  return hasExecutionCapability(provider, "translate-text");
}

export function isManagedAiTranslationProviderId(providerId: TranslationProviderId): boolean {
  const provider = getTranslationProviderById(providerId);
  return provider ? hasExecutionCapability(provider, "generate-text") : false;
}

export function toTranslationProviderStatusFromAiState(
  state: AiProviderState,
): TranslationProviderStatus {
  return toExecutionProviderStatusFromAiState(state);
}

export function normalizeRegisteredTranslationProviderId(
  providerId: string | undefined | null,
): TranslationProviderId | undefined {
  const normalizedProviderId = normalizeExecutionProviderId(providerId);
  if (!normalizedProviderId) {
    return undefined;
  }

  const provider = getExecutionProviderById(normalizedProviderId);
  return provider && isTranslationProvider(provider) ? normalizedProviderId : undefined;
}

export function getTranslationProviderById(
  providerId: TranslationProviderId,
): ExtensionTranslationProvider | null {
  const provider = getExecutionProviderById(providerId);
  return provider && isTranslationProvider(provider) ? provider : null;
}

export function getRegisteredTranslationProviders(): ExtensionTranslationProvider[] {
  return getRegisteredExecutionProviders().filter(isTranslationProvider);
}

export function listRegisteredTranslationProviderIds(): TranslationProviderId[] {
  return getRegisteredTranslationProviders().map((provider) => provider.id);
}

export async function translateWithRegisteredTranslationProvider(
  providerId: TranslationProviderId,
  request: {
    sourceLanguage?: string;
    targetLanguage: string;
    text: string;
  },
  context?: TranslationProviderContext,
): Promise<string> {
  const result = await dispatchExecutionTranslate(
    {
      providerId,
      sourceLanguage: request.sourceLanguage,
      targetLanguage: request.targetLanguage,
      text: request.text,
    },
    context,
  );

  return result.texts[0] ?? request.text;
}

export async function translateBatchWithRegisteredTranslationProvider(
  providerId: TranslationProviderId,
  request: TranslationBatchRequest,
  context?: TranslationProviderContext,
): Promise<string[]> {
  const result = await dispatchExecutionTranslateBatch(
    {
      providerId,
      sourceLanguage: request.sourceLanguage,
      targetLanguage: request.targetLanguage,
      texts: request.texts,
    },
    context,
  );

  return result.texts;
}

export function getTranslationProviderSelectionLabel(
  providerId: TranslationProviderId,
): string | undefined {
  return getTranslationProviderById(providerId)?.meta.label;
}

export function isAnylangTranslationProvider(providerId: TranslationProviderId): boolean {
  const provider = getTranslationProviderById(providerId);
  return provider ? isAnylangProviderMeta(provider.meta) : false;
}

export function getTranslationProviderTransport(
  providerId: TranslationProviderId,
  context?: TranslationProviderContext,
): TranslationTransport | undefined {
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    return undefined;
  }

  return isAnylangProviderMeta(provider.meta)
    ? resolveAnylangTransport(provider.meta, context)
    : provider.meta.transport;
}

function normalizeProviderVariantSegment(value: string | undefined): string | undefined {
  const normalizedValue = value?.trim();
  if (!normalizedValue) {
    return undefined;
  }

  return normalizedValue.replace(/\/+$/, "");
}

function shouldIncludeModelVariant(provider: ExecutionProvider): boolean {
  return hasExecutionCapability(provider, "generate-text");
}

export function getTranslationProviderVariant(
  providerId: TranslationProviderId,
  context?: TranslationProviderContext,
): string {
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    return "unknown";
  }

  const segments: string[] = [
    getTranslationProviderTransport(providerId, context) ?? provider.meta.transport,
  ];

  const baseUrl = normalizeProviderVariantSegment(context?.baseUrl);
  if (
    baseUrl &&
    (isAnylangProviderMeta(provider.meta) ||
      providerSupportsConfigField(inferTranslationProviderDefinition(provider), "baseUrl"))
  ) {
    segments.push(`base=${baseUrl}`);
  }

  const model = normalizeProviderVariantSegment(context?.model);
  if (model && shouldIncludeModelVariant(provider)) {
    segments.push(`model=${model}`);
  }

  const registryUrl = normalizeProviderVariantSegment(context?.registryUrl);
  if (
    registryUrl &&
    providerSupportsConfigField(inferTranslationProviderDefinition(provider), "registryUrl")
  ) {
    segments.push(`registry=${registryUrl}`);
  }

  return segments.join("|");
}

export type { TranslationLanguagePair, TranslationTaskKind };
