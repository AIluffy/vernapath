import { setCachedTranslationResults } from "~/lib/domains/translation/cache";
import { recordDuration, recordTranslationPerformanceSample } from "~/lib/support/shared/metrics";
import type {
  TranslationExecutionTextsResult,
  TranslationExecutionCacheContext,
  TranslationExecutionPerformance,
} from "./execute-translation-texts";
import type { TranslationRoutePlan } from "./plan-translation-route";
import type { TranslationResult } from "~/lib/domains/translation/types";

function nowMs(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function resolveSiteHost(url: string): string {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return "unknown";
  }
}

function createFallbackExecutionPerformance(
  executionResult: TranslationExecutionTextsResult,
): TranslationExecutionPerformance {
  return {
    requestedTextCount: executionResult.cacheHits + executionResult.cacheMisses,
    uniqueTextCount: executionResult.cacheHits + executionResult.cacheMisses,
    providerTextCount: executionResult.cacheMisses,
    batchCount: executionResult.cacheHits + executionResult.cacheMisses > 0 ? 1 : 0,
    providerCallCount: executionResult.cacheMisses > 0 ? 1 : 0,
    cacheHits: executionResult.cacheHits,
    cacheMisses: executionResult.cacheMisses,
    providerDurationMs: 0,
    cacheLookupDurationMs: 0,
  };
}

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
    performance?: {
      startedAt?: string;
      routePlanningDurationMs: number;
      domTranslationDurationMs: number;
      totalDurationMs?: number;
    };
  },
): Promise<TranslationResult> {
  let cacheWriteDurationMs = 0;
  if (options.cacheContext.enabled && executionResult.pendingCacheWrites.length > 0) {
    const cacheWriteStartedAt = nowMs();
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
    cacheWriteDurationMs = nowMs() - cacheWriteStartedAt;
  }

  const totalDurationMs =
    options.performance?.totalDurationMs ?? nowMs() - options.translationStartedAt;
  recordDuration("translation.fallback.duration", totalDurationMs);
  const status = domResult.translatedNodes > 0 ? "success" : "failed";
  const latestRouteTrace = {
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
  } satisfies TranslationResult["latestRouteTrace"];
  const executionPerformance =
    executionResult.performance ?? createFallbackExecutionPerformance(executionResult);

  if (routePlan.settings.performanceTracingEnabled) {
    recordTranslationPerformanceSample({
      siteHost: resolveSiteHost(options.cacheContext.url),
      startedAt: options.performance?.startedAt ?? new Date().toISOString(),
      completedAt: new Date().toISOString(),
      status,
      sourceLanguage: routePlan.request.sourceLanguage,
      targetLanguage: routePlan.request.targetLanguage,
      providerId: executionResult.selectedCandidate.providerId,
      providerVariant: executionResult.selectedCandidate.providerVariant,
      transport: executionResult.selectedCandidate.providerContext.transport,
      executionHost: executionResult.executionHost,
      executionMode: executionResult.executionMode,
      translatedNodes: domResult.translatedNodes,
      requestedTextCount: executionPerformance.requestedTextCount,
      uniqueTextCount: executionPerformance.uniqueTextCount,
      providerTextCount: executionPerformance.providerTextCount,
      batchCount: executionPerformance.batchCount,
      providerCallCount: executionPerformance.providerCallCount,
      cacheHits: executionResult.cacheHits,
      cacheMisses: executionResult.cacheMisses,
      totalDurationMs,
      routePlanningDurationMs: options.performance?.routePlanningDurationMs ?? 0,
      domTranslationDurationMs: options.performance?.domTranslationDurationMs ?? 0,
      providerDurationMs: executionPerformance.providerDurationMs,
      cacheLookupDurationMs: executionPerformance.cacheLookupDurationMs,
      cacheWriteDurationMs,
      failureReason:
        status === "failed"
          ? (executionResult.primaryFailureReason ?? latestRouteTrace.detail)
          : undefined,
    });
  }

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
    latestRouteTrace,
    attemptedProviders: executionResult.attemptedProviders.map((attempt) => ({ ...attempt })),
  };
}
