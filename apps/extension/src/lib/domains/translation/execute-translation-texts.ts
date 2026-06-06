import {
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "~/lib/support/execution-providers/dispatcher";
import type { ExecutionDispatchResult } from "~/lib/support/execution-providers/types";
import { getCachedTranslationResults } from "~/lib/domains/translation/cache";
import { createLogger } from "~/lib/support/shared/logger";
import {
  getTranslationProviderById,
  type TranslationProviderId,
} from "~/lib/domains/translation/providers/registry";
import type { LatestRouteTraceAttempt } from "~/lib/domains/translation/types";
import { normalizeWhitespace } from "~/utils";
import type { ActiveTranslationProviderRouteCandidate } from "./active-provider-plan";
import type { TranslationRoutePlan } from "./plan-translation-route";

const logger = createLogger("translation-execution");

interface PendingTranslationCacheWrite {
  originalText: string;
  translatedText: string;
  providerId: TranslationProviderId;
  providerVariant: string;
}

export interface TranslationExecutionTextsResult {
  selectedCandidate: ActiveTranslationProviderRouteCandidate;
  translations: Map<string, string>;
  cacheHits: number;
  cacheMisses: number;
  attemptedProviders: LatestRouteTraceAttempt[];
  selectionReason: string;
  fallbackTriggered: boolean;
  primaryFailureReason?: string;
  executionHost?: ExecutionDispatchResult["executionHost"];
  executionMode?: ExecutionDispatchResult["executionMode"];
  pendingCacheWrites: PendingTranslationCacheWrite[];
  performance: TranslationExecutionPerformance;
}

export interface TranslationExecutionCacheContext {
  url: string;
  enabled: boolean;
  maxEntries: number;
}

interface CandidateTextsExecutionResult {
  translations: Map<string, string>;
  cacheHits: number;
  cacheMisses: number;
  pendingCacheWrites: PendingTranslationCacheWrite[];
  executionHost?: ExecutionDispatchResult["executionHost"];
  executionMode?: ExecutionDispatchResult["executionMode"];
}

export interface TranslationExecutionPerformance {
  requestedTextCount: number;
  uniqueTextCount: number;
  providerTextCount: number;
  batchCount: number;
  providerCallCount: number;
  cacheHits: number;
  cacheMisses: number;
  providerDurationMs: number;
  cacheLookupDurationMs: number;
}

function nowMs(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function createExecutionPerformance(
  requestedTextCount: number,
  uniqueTextCount: number,
): TranslationExecutionPerformance {
  return {
    requestedTextCount,
    uniqueTextCount,
    providerTextCount: 0,
    batchCount: uniqueTextCount > 0 ? 1 : 0,
    providerCallCount: 0,
    cacheHits: 0,
    cacheMisses: 0,
    providerDurationMs: 0,
    cacheLookupDurationMs: 0,
  };
}

function markFailedAttempt(
  attempts: LatestRouteTraceAttempt[],
  detail: string,
): LatestRouteTraceAttempt[] {
  return attempts.map((attempt) =>
    attempt.reasonCode === "selected"
      ? {
          ...attempt,
          stage: "fallback",
          reasonCode: "failed",
          reason: `${attempt.reason} Provider execution failed: ${detail}.`,
        }
      : { ...attempt },
  );
}

function normalizeExecutionError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function resolveCandidateSourceLanguage(
  plan: TranslationRoutePlan,
  candidate: ActiveTranslationProviderRouteCandidate,
): string | undefined {
  const candidateSourceLanguage = candidate.providerContext.sourceLanguage?.trim();
  if (candidateSourceLanguage && candidateSourceLanguage !== "auto") {
    return candidateSourceLanguage;
  }

  return plan.request.sourceLanguage;
}

function createFailedExecutionResult(
  plan: TranslationRoutePlan,
  attemptedProviders: LatestRouteTraceAttempt[],
  failureReason: string,
  uniqueTextCount: number,
  fallbackTriggered: boolean,
  performance: TranslationExecutionPerformance,
): TranslationExecutionTextsResult {
  return {
    selectedCandidate: plan.activeProvider,
    translations: new Map(),
    cacheHits: 0,
    cacheMisses: uniqueTextCount,
    attemptedProviders,
    selectionReason: plan.activeProvider.selectionReason,
    fallbackTriggered,
    primaryFailureReason: failureReason,
    pendingCacheWrites: [],
    performance,
  };
}

async function executeCandidateTexts(
  plan: TranslationRoutePlan,
  candidate: ActiveTranslationProviderRouteCandidate,
  uniqueTexts: string[],
  cacheContext: TranslationExecutionCacheContext,
  performance: TranslationExecutionPerformance,
): Promise<CandidateTextsExecutionResult> {
  const translations = new Map<string, string>();
  let cacheHits = 0;
  let cacheMisses = 0;

  if (cacheContext.enabled) {
    const cacheLookupStartedAt = nowMs();
    const cachedResults = await getCachedTranslationResults(
      uniqueTexts.map((originalText) => ({
        url: cacheContext.url,
        text: originalText,
        targetLanguage: plan.request.targetLanguage,
        providerId: candidate.providerId,
        providerVariant: candidate.providerVariant,
      })),
    );
    performance.cacheLookupDurationMs += nowMs() - cacheLookupStartedAt;

    for (const [index, originalText] of uniqueTexts.entries()) {
      const cached = cachedResults[index];
      if (cached?.hit && cached.entry) {
        translations.set(originalText, cached.entry.translatedText);
        cacheHits += 1;
        continue;
      }

      cacheMisses += 1;
    }
  } else {
    cacheMisses = uniqueTexts.length;
  }
  performance.cacheHits += cacheHits;
  performance.cacheMisses += cacheMisses;

  const pendingTexts = uniqueTexts.filter((text) => !translations.has(text));
  performance.providerTextCount += pendingTexts.length;
  if (pendingTexts.length === 0) {
    return {
      translations,
      cacheHits,
      cacheMisses,
      pendingCacheWrites: [],
    };
  }

  const provider = getTranslationProviderById(candidate.providerId);
  if (!provider) {
    throw new Error(`Missing translation provider ${candidate.providerId}`);
  }

  const sourceLanguage = resolveCandidateSourceLanguage(plan, candidate);
  let executionResult: ExecutionDispatchResult | undefined;
  if (provider.translateBatch && pendingTexts.length > 1) {
    const providerStartedAt = nowMs();
    performance.providerCallCount += 1;
    try {
      executionResult = await dispatchExecutionTranslateBatch(
        {
          providerId: candidate.providerId,
          sourceLanguage,
          targetLanguage: plan.request.targetLanguage,
          texts: pendingTexts,
        },
        candidate.providerContext,
      );
    } finally {
      performance.providerDurationMs += nowMs() - providerStartedAt;
    }

    pendingTexts.forEach((text, index) => {
      translations.set(text, executionResult!.texts[index] ?? text);
    });
  } else {
    const translatedTexts: string[] = [];
    let lastExecutionResult: ExecutionDispatchResult | undefined;

    for (const text of pendingTexts) {
      const providerStartedAt = nowMs();
      performance.providerCallCount += 1;
      try {
        lastExecutionResult = await dispatchExecutionTranslate(
          {
            providerId: candidate.providerId,
            sourceLanguage,
            targetLanguage: plan.request.targetLanguage,
            text,
          },
          candidate.providerContext,
        );
      } finally {
        performance.providerDurationMs += nowMs() - providerStartedAt;
      }
      translatedTexts.push(lastExecutionResult.texts[0] ?? text);
    }

    executionResult = lastExecutionResult
      ? {
          ...lastExecutionResult,
          texts: translatedTexts,
          executionMode: "single",
        }
      : undefined;
    pendingTexts.forEach((text, index) => {
      translations.set(text, translatedTexts[index] ?? text);
    });
  }

  return {
    translations,
    cacheHits,
    cacheMisses,
    executionHost: executionResult?.executionHost,
    executionMode: executionResult?.executionMode,
    pendingCacheWrites: pendingTexts.map((originalText) => ({
      originalText,
      translatedText: translations.get(originalText) ?? originalText,
      providerId: candidate.providerId,
      providerVariant: candidate.providerVariant,
    })),
  };
}

function createEmptyExecutionResult(plan: TranslationRoutePlan): TranslationExecutionTextsResult {
  return {
    selectedCandidate: plan.activeProvider,
    translations: new Map(),
    cacheHits: 0,
    cacheMisses: 0,
    attemptedProviders: plan.activeProvider.attempts.map((attempt) => ({ ...attempt })),
    selectionReason: plan.activeProvider.selectionReason,
    fallbackTriggered: false,
    pendingCacheWrites: [],
    performance: createExecutionPerformance(0, 0),
  };
}

export async function executeTranslationTexts(
  plan: TranslationRoutePlan,
  texts: string[],
  cacheContext: TranslationExecutionCacheContext,
): Promise<TranslationExecutionTextsResult> {
  const uniqueTexts = Array.from(
    new Set(texts.map((text) => normalizeWhitespace(text)).filter(Boolean)),
  );
  const performance = createExecutionPerformance(texts.length, uniqueTexts.length);
  if (uniqueTexts.length === 0) {
    return {
      ...createEmptyExecutionResult(plan),
      performance,
    };
  }

  let result: CandidateTextsExecutionResult;
  try {
    result = await executeCandidateTexts(
      plan,
      plan.activeProvider,
      uniqueTexts,
      cacheContext,
      performance,
    );
  } catch (error: unknown) {
    const failureReason = normalizeExecutionError(error);
    logger.warn("Selected translation provider execution failed", {
      providerId: plan.activeProvider.providerId,
      error: failureReason,
    });

    return createFailedExecutionResult(
      plan,
      markFailedAttempt(plan.activeProvider.attempts, failureReason),
      failureReason,
      uniqueTexts.length,
      false,
      performance,
    );
  }

  return {
    selectedCandidate: plan.activeProvider,
    translations: result.translations,
    cacheHits: result.cacheHits,
    cacheMisses: result.cacheMisses,
    attemptedProviders: plan.activeProvider.attempts.map((attempt) => ({ ...attempt })),
    selectionReason: plan.activeProvider.selectionReason,
    fallbackTriggered: false,
    executionHost: result.executionHost,
    executionMode: result.executionMode,
    pendingCacheWrites: result.pendingCacheWrites,
    performance,
  };
}
