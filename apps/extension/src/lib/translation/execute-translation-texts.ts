import {
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "../execution-providers/dispatcher";
import { translateTextsWithAiGatewayCandidate } from "~/lib/ai/gateway";
import type { ExecutionDispatchResult } from "../execution-providers/types";
import { normalizeWhitespace } from "~/utils";
import { getCachedTranslationResult } from "~/lib/translation/cache";
import { createLogger } from "~/lib/shared/logger";
import { incrementMetric } from "~/lib/shared/metrics";
import {
  getTranslationProviderById,
  type TranslationProviderId,
} from "~/lib/translation/providers/base";
import type { LatestRouteTraceAttempt } from "~/lib/translation/types";
import type { TranslationRouteCandidatePlan, TranslationRoutePlan } from "./plan-translation-route";

const logger = createLogger("translation-execution");

export interface PendingTranslationCacheWrite {
  originalText: string;
  translatedText: string;
  providerId: TranslationProviderId;
  providerVariant: string;
}

export interface TranslationExecutionTextsResult {
  selectedCandidate: TranslationRouteCandidatePlan;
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

function markSelectedAttempt(
  attempts: LatestRouteTraceAttempt[],
  outcome: "failed" | "fallback-selected",
  detail?: string,
): LatestRouteTraceAttempt[] {
  return attempts.map((attempt) =>
    attempt.reasonCode === "selected"
      ? {
          ...attempt,
          stage: "fallback",
          reasonCode: outcome,
          reason:
            outcome === "failed"
              ? `${attempt.reason} Provider execution failed: ${detail ?? "Unknown error"}.`
              : `${attempt.reason} Selected as fast fallback after an earlier provider failed.`,
        }
      : { ...attempt, stage: attempt.stage ?? "fallback" },
  );
}

async function executeCandidateTexts(
  plan: TranslationRoutePlan,
  candidate: TranslationRouteCandidatePlan,
  uniqueTexts: string[],
  cacheContext: TranslationExecutionCacheContext,
): Promise<{
  translations: Map<string, string>;
  cacheHits: number;
  cacheMisses: number;
  pendingCacheWrites: PendingTranslationCacheWrite[];
  executionHost?: ExecutionDispatchResult["executionHost"];
  executionMode?: ExecutionDispatchResult["executionMode"];
}> {
  const translations = new Map<string, string>();
  let cacheHits = 0;
  let cacheMisses = 0;

  if (cacheContext.enabled) {
    for (const originalText of uniqueTexts) {
      const cached = await getCachedTranslationResult(
        cacheContext.url,
        originalText,
        plan.request.targetLanguage,
        candidate.providerId,
        candidate.providerVariant,
      );
      if (cached.hit && cached.entry) {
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
  if (!provider && !candidate.aiGatewayCandidate) {
    throw new Error(`Missing translation provider ${candidate.providerId}`);
  }

  let executionResult: ExecutionDispatchResult | undefined;
  if (candidate.aiGatewayCandidate) {
    const result = await translateTextsWithAiGatewayCandidate(
      candidate.aiGatewayCandidate,
      {
        sourceLanguage: plan.request.sourceLanguage,
        targetLanguage: plan.request.targetLanguage,
        texts: pendingTexts,
      },
      {
        retryCount: plan.settings.ai.retryCount,
      },
    );
    pendingTexts.forEach((text, index) => {
      translations.set(text, result.texts[index] ?? text);
    });

    executionResult = {
      texts: result.texts,
      providerId: candidate.providerId,
      transport: candidate.providerContext.transport ?? "http-api",
      executionHost: candidate.providerId === "webllm" ? "offscreen" : "background",
      executionMode: "single",
      model: candidate.providerContext.model,
      baseUrl: candidate.providerContext.baseUrl,
    };
  } else if (provider?.translateBatch && pendingTexts.length > 1) {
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

export async function executeTranslationTexts(
  plan: TranslationRoutePlan,
  texts: string[],
  cacheContext: TranslationExecutionCacheContext,
): Promise<TranslationExecutionTextsResult> {
  const uniqueTexts = Array.from(
    new Set(texts.map((text) => normalizeWhitespace(text)).filter(Boolean)),
  );
  if (uniqueTexts.length === 0) {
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

  let attempts = plan.primary.attempts.map((attempt) => ({ ...attempt }));
  let lastError: Error | null = null;
  let primaryFailureReason: string | undefined;

  for (const [index, candidate] of plan.candidates.entries()) {
    try {
      const result = await executeCandidateTexts(plan, candidate, uniqueTexts, cacheContext);
      const selectionReason =
        index === 0
          ? candidate.selectionReason
          : `${plan.primary.selectionReason} Fast fallback engaged after ${primaryFailureReason ?? "an earlier provider failed"}. ${candidate.selectionReason}`;

      return {
        selectedCandidate: candidate,
        translations: result.translations,
        cacheHits: result.cacheHits,
        cacheMisses: result.cacheMisses,
        attemptedProviders:
          index === 0
            ? attempts
            : [...attempts, ...markSelectedAttempt(candidate.attempts, "fallback-selected")],
        selectionReason,
        fallbackTriggered: index > 0,
        primaryFailureReason,
        executionHost: result.executionHost,
        executionMode: result.executionMode,
        pendingCacheWrites: result.pendingCacheWrites,
      };
    } catch (error: unknown) {
      const failureReason = error instanceof Error ? error.message : String(error);
      lastError = error instanceof Error ? error : new Error(failureReason);

      logger.warn("Translation provider execution failed", {
        providerId: candidate.providerId,
        error: failureReason,
      });
      incrementMetric("translation.provider.fast-fallback", 1);

      if (index === 0) {
        primaryFailureReason = failureReason;
      }

      attempts =
        index === 0
          ? markSelectedAttempt(candidate.attempts, "failed", failureReason)
          : [...attempts, ...markSelectedAttempt(candidate.attempts, "failed", failureReason)];
    }
  }

  throw lastError ?? new Error("No translation provider could execute the request.");
}
