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
} from "~/lib/domains/translation/providers/base";
import type { LatestRouteTraceAttempt } from "~/lib/domains/translation/types";
import { normalizeWhitespace } from "~/utils";
import type { TranslationFallbackRouteCandidate } from "./fallback-policy";
import type { TranslationRoutePlan } from "./plan-translation-route";

const logger = createLogger("translation-execution");

export interface PendingTranslationCacheWrite {
  originalText: string;
  translatedText: string;
  providerId: TranslationProviderId;
  providerVariant: string;
}

export interface TranslationExecutionTextsResult {
  selectedCandidate: TranslationFallbackRouteCandidate;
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

function createFailedExecutionResult(
  plan: TranslationRoutePlan,
  attemptedProviders: LatestRouteTraceAttempt[],
  failureReason: string,
  uniqueTextCount: number,
  fallbackTriggered: boolean,
): TranslationExecutionTextsResult {
  return {
    selectedCandidate: plan.primary,
    translations: new Map(),
    cacheHits: 0,
    cacheMisses: uniqueTextCount,
    attemptedProviders,
    selectionReason: plan.primary.selectionReason,
    fallbackTriggered,
    primaryFailureReason: failureReason,
    pendingCacheWrites: [],
  };
}

async function executeCandidateTexts(
  plan: TranslationRoutePlan,
  candidate: TranslationFallbackRouteCandidate,
  uniqueTexts: string[],
  cacheContext: TranslationExecutionCacheContext,
): Promise<CandidateTextsExecutionResult> {
  const translations = new Map<string, string>();
  let cacheHits = 0;
  let cacheMisses = 0;

  if (cacheContext.enabled) {
    const cachedResults = await getCachedTranslationResults(
      uniqueTexts.map((originalText) => ({
        url: cacheContext.url,
        text: originalText,
        targetLanguage: plan.request.targetLanguage,
        providerId: candidate.providerId,
        providerVariant: candidate.providerVariant,
      })),
    );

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

  const pendingTexts = uniqueTexts.filter((text) => !translations.has(text));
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

  let executionResult: ExecutionDispatchResult | undefined;
  if (provider.translateBatch && pendingTexts.length > 1) {
    executionResult = await dispatchExecutionTranslateBatch(
      {
        providerId: candidate.providerId,
        sourceLanguage: plan.request.sourceLanguage,
        targetLanguage: plan.request.targetLanguage,
        texts: pendingTexts,
      },
      candidate.providerContext,
    );

    pendingTexts.forEach((text, index) => {
      translations.set(text, executionResult!.texts[index] ?? text);
    });
  } else {
    const translatedTexts: string[] = [];
    let lastExecutionResult: ExecutionDispatchResult | undefined;

    for (const text of pendingTexts) {
      lastExecutionResult = await dispatchExecutionTranslate(
        {
          providerId: candidate.providerId,
          sourceLanguage: plan.request.sourceLanguage,
          targetLanguage: plan.request.targetLanguage,
          text,
        },
        candidate.providerContext,
      );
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
    selectedCandidate: plan.primary,
    translations: new Map(),
    cacheHits: 0,
    cacheMisses: 0,
    attemptedProviders: plan.primary.attempts.map((attempt) => ({ ...attempt })),
    selectionReason: plan.primary.selectionReason,
    fallbackTriggered: false,
    pendingCacheWrites: [],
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
  if (uniqueTexts.length === 0) {
    return createEmptyExecutionResult(plan);
  }

  let result: CandidateTextsExecutionResult;
  try {
    result = await executeCandidateTexts(plan, plan.primary, uniqueTexts, cacheContext);
  } catch (error: unknown) {
    const failureReason = normalizeExecutionError(error);
    logger.warn("Selected translation provider execution failed", {
      providerId: plan.primary.providerId,
      error: failureReason,
    });

    return createFailedExecutionResult(
      plan,
      markFailedAttempt(plan.primary.attempts, failureReason),
      failureReason,
      uniqueTexts.length,
      false,
    );
  }

  return {
    selectedCandidate: plan.primary,
    translations: result.translations,
    cacheHits: result.cacheHits,
    cacheMisses: result.cacheMisses,
    attemptedProviders: plan.primary.attempts.map((attempt) => ({ ...attempt })),
    selectionReason: plan.primary.selectionReason,
    fallbackTriggered: false,
    executionHost: result.executionHost,
    executionMode: result.executionMode,
    pendingCacheWrites: result.pendingCacheWrites,
  };
}

export async function executeAutoFallbackTranslationTexts(
  plan: TranslationRoutePlan,
  texts: string[],
  cacheContext: TranslationExecutionCacheContext,
): Promise<TranslationExecutionTextsResult> {
  const uniqueTexts = Array.from(
    new Set(texts.map((text) => normalizeWhitespace(text)).filter(Boolean)),
  );
  if (uniqueTexts.length === 0) {
    return createEmptyExecutionResult(plan);
  }

  const candidates = [plan.primary, ...plan.fallbacks];
  let attempts: LatestRouteTraceAttempt[] = [];
  let primaryFailureReason: string | undefined;
  let lastError: Error | undefined;

  for (const [index, candidate] of candidates.entries()) {
    try {
      const result = await executeCandidateTexts(plan, candidate, uniqueTexts, cacheContext);
      return {
        selectedCandidate: candidate,
        translations: result.translations,
        cacheHits: result.cacheHits,
        cacheMisses: result.cacheMisses,
        attemptedProviders:
          index === 0
            ? candidate.attempts.map((attempt) => ({ ...attempt }))
            : [...attempts, ...candidate.attempts.map((attempt) => ({ ...attempt }))],
        selectionReason: candidate.selectionReason,
        fallbackTriggered: index > 0,
        primaryFailureReason,
        executionHost: result.executionHost,
        executionMode: result.executionMode,
        pendingCacheWrites: result.pendingCacheWrites,
      };
    } catch (error: unknown) {
      const failureReason = error instanceof Error ? error.message : String(error);
      logger.warn("Translation provider execution failed", {
        providerId: candidate.providerId,
        error: failureReason,
      });

      if (index === 0) {
        primaryFailureReason = failureReason;
      }

      attempts = [...attempts, ...markFailedAttempt(candidate.attempts, failureReason)];
      lastError = error instanceof Error ? error : new Error(failureReason);
    }
  }

  const failureReason =
    lastError?.message ?? "No provider in the explicit auto-fallback route could execute.";
  return createFailedExecutionResult(
    plan,
    attempts,
    primaryFailureReason ?? failureReason,
    uniqueTexts.length,
    candidates.length > 1,
  );
}
