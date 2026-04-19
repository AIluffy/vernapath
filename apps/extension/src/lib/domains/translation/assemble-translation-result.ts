import { setCachedTranslationResults } from "~/lib/domains/translation/cache";
import { recordDuration } from "~/lib/support/shared/metrics";
import type {
  TranslationExecutionTextsResult,
  TranslationExecutionCacheContext,
} from "./execute-translation-texts";
import type { TranslationRoutePlan } from "./plan-translation-route";
import type { TranslationResult } from "~/lib/domains/translation/types";

export async function assembleTranslationResult(
  routePlan: TranslationRoutePlan,
  executionResult: TranslationExecutionTextsResult,
  domResult: {
    translatedNodes: number;
    mutations: TranslationResult["mutations"];
  },
  options: {
    persistent?: boolean;
    translationStartedAt: number;
    cacheContext: TranslationExecutionCacheContext;
  },
): Promise<TranslationResult> {
  if (options.cacheContext.enabled && executionResult.pendingCacheWrites.length > 0) {
    await setCachedTranslationResults(
      executionResult.pendingCacheWrites.map((entry) => ({
        url: options.cacheContext.url,
        text: entry.originalText,
        targetLanguage: routePlan.request.targetLanguage,
        providerId: entry.providerId,
        providerVariant: entry.providerVariant,
        translatedText: entry.translatedText,
      })),
      options.cacheContext.maxEntries,
    );
  }

  recordDuration("translation.fallback.duration", performance.now() - options.translationStartedAt);
  const status = domResult.translatedNodes > 0 ? "success" : "failed";

  return {
    status,
    provider: executionResult.selectedCandidate.providerId,
    sourceLanguage: routePlan.request.sourceLanguage,
    targetLanguage: routePlan.request.targetLanguage,
    translatedNodes: domResult.translatedNodes,
    mutations: domResult.mutations,
    selectionReason: executionResult.selectionReason,
    cacheHits: executionResult.cacheHits,
    cacheMisses: executionResult.cacheMisses,
    executionHost: executionResult.executionHost,
    executionMode: executionResult.executionMode,
    latestRouteTrace: {
      requestedSourceLanguage: routePlan.request.sourceLanguage,
      requestedTargetLanguage: routePlan.request.targetLanguage,
      selectedProvider: executionResult.selectedCandidate.providerId,
      selectedTransport: executionResult.selectedCandidate.providerContext.transport,
      selectedProviderVariant: executionResult.selectedCandidate.providerVariant,
      selectionReason: executionResult.selectionReason,
      attempts: executionResult.attemptedProviders.map((attempt) => ({ ...attempt })),
      cacheHits: executionResult.cacheHits,
      cacheMisses: executionResult.cacheMisses,
      translatedNodes: domResult.translatedNodes,
      executionHost: executionResult.executionHost,
      executionMode: executionResult.executionMode,
      fallbackTriggered: executionResult.fallbackTriggered,
      primaryFailureReason: executionResult.primaryFailureReason,
      domTranslationState: status === "success" && options.persistent ? "translated" : "idle",
      outcome: status === "success" ? "translation-success" : "translation-failed",
      detail:
        status === "success"
          ? `Fallback translation applied ${domResult.translatedNodes} node mutations.`
          : "Fallback translation did not mutate any page nodes.",
      updatedAt: new Date().toISOString(),
    },
    attemptedProviders: executionResult.attemptedProviders.map((attempt) => ({ ...attempt })),
  };
}
