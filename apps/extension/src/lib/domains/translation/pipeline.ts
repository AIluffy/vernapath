import { applyDomTranslations } from "./apply-dom-translations";
import { assembleTranslationResult } from "./assemble-translation-result";
import {
  executeAutoFallbackTranslationTexts,
  executeTranslationTexts,
} from "./execute-translation-texts";
import type { TranslationExecutionTextsResult } from "./execute-translation-texts";
import { planTranslationRoute } from "./plan-translation-route";
import type { PageTranslationDomSession } from "~/lib/domains/translation/dom/engine";
import type {
  LatestRouteTrace,
  TranslationProgress,
  TranslationRequest,
  TranslationResult,
} from "~/lib/domains/translation/types";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import { createLogger } from "~/lib/support/shared/logger";

const logger = createLogger("translation-pipeline");

function mergeTranslationExecutionResults(
  current: TranslationExecutionTextsResult | undefined,
  next: TranslationExecutionTextsResult,
): TranslationExecutionTextsResult {
  if (!current) {
    return next;
  }

  return {
    selectedCandidate: next.selectedCandidate,
    translations: new Map([...current.translations, ...next.translations]),
    cacheHits: current.cacheHits + next.cacheHits,
    cacheMisses: current.cacheMisses + next.cacheMisses,
    attemptedProviders: [...current.attemptedProviders, ...next.attemptedProviders],
    selectionReason: next.selectionReason,
    fallbackTriggered: current.fallbackTriggered || next.fallbackTriggered,
    primaryFailureReason: current.primaryFailureReason ?? next.primaryFailureReason,
    executionHost: next.executionHost ?? current.executionHost,
    executionMode: next.executionMode ?? current.executionMode,
    pendingCacheWrites: [...current.pendingCacheWrites, ...next.pendingCacheWrites],
  };
}

export async function runTranslationPipeline(
  input: TranslationRequest,
  documentRef: Document = document,
  options: {
    allowedProviderIds?: TranslationProviderId[];
    persistent?: boolean;
    lazy?: boolean;
    onSession?: (session: PageTranslationDomSession) => void;
    onProgress?: (progress: TranslationProgress) => void;
  } = {},
): Promise<TranslationResult> {
  if (options.allowedProviderIds && options.allowedProviderIds.length === 0) {
    throw new Error("At least one translation provider must be allowed.");
  }

  const routePlan = await planTranslationRoute(input, {
    allowedProviderIds: options.allowedProviderIds,
  });
  logger.info("Translation route planned", {
    primaryProvider: routePlan.primary.providerId,
    primaryTransport: routePlan.primary.providerContext.transport,
    primaryModel: routePlan.primary.providerContext.model || "(none)",
    fallbackMode: routePlan.fallbackPolicy.mode,
    fallbackCount: routePlan.fallbacks.length,
    targetLanguage: input.targetLanguage,
    sourceLanguage: input.sourceLanguage,
  });
  const rootElement = documentRef.body ?? documentRef.documentElement;

  if (!rootElement) {
    logger.warn("Translation pipeline aborted: no root element");
    const latestRouteTrace: LatestRouteTrace = {
      requestedSourceLanguage: input.sourceLanguage,
      requestedTargetLanguage: input.targetLanguage,
      selectedProvider: routePlan.primary.providerId,
      selectedTransport: routePlan.primary.providerContext.transport,
      selectedProviderVariant: routePlan.primary.providerVariant,
      selectionReason: routePlan.primary.selectionReason,
      attempts: routePlan.primary.attempts.map((attempt) => ({ ...attempt })),
      cacheHits: 0,
      cacheMisses: 0,
      fallbackTriggered: false,
      domTranslationState: "idle",
      outcome: "translation-failed",
      detail: "The page does not expose a translatable root element.",
      updatedAt: new Date().toISOString(),
    };

    return {
      status: "failed",
      provider: routePlan.primary.providerId,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      translatedNodes: 0,
      mutations: [],
      selectionReason: `${routePlan.primary.selectionReason} The page does not expose a translatable root element.`,
      cacheHits: 0,
      cacheMisses: 0,
      latestRouteTrace,
      attemptedProviders: latestRouteTrace.attempts.map((attempt) => ({ ...attempt })),
    };
  }

  const translationStartedAt = performance.now();
  let executionResult: TranslationExecutionTextsResult | undefined;

  const domTranslationResult = await applyDomTranslations(
    rootElement,
    async (texts) => {
      const executeTexts =
        routePlan.fallbackPolicy.mode === "auto-fallback"
          ? executeAutoFallbackTranslationTexts
          : executeTranslationTexts;
      logger.info("Translating extracted texts", {
        textCount: texts.length,
        texts: texts.map((t) => t.slice(0, 80)),
      });
      const batchExecutionResult = await executeTexts(routePlan, texts, {
        url: window.location.href,
        enabled: routePlan.settings.cacheEnabled && routePlan.settings.translationCacheEnabled,
        maxEntries: routePlan.settings.maxCacheEntries,
      });
      executionResult = mergeTranslationExecutionResults(executionResult, batchExecutionResult);
      return batchExecutionResult.translations;
    },
    {
      ...(input.maxNodes === undefined ? {} : { maxNodes: input.maxNodes }),
      lazy: options.lazy,
      persistent: options.persistent,
      onSession: options.onSession,
      onProgress: options.onProgress,
    },
  );

  const finalizedExecutionResult =
    executionResult ??
    ({
      selectedCandidate: routePlan.primary,
      translations: new Map(),
      cacheHits: 0,
      cacheMisses: 0,
      attemptedProviders: routePlan.primary.attempts.map((attempt) => ({ ...attempt })),
      selectionReason: routePlan.primary.selectionReason,
      fallbackTriggered: false,
      pendingCacheWrites: [],
    } satisfies TranslationExecutionTextsResult);

  const result = await assembleTranslationResult(
    routePlan,
    finalizedExecutionResult,
    domTranslationResult,
    {
      persistent: options.persistent,
      translationStartedAt,
      cacheContext: {
        url: window.location.href,
        enabled: routePlan.settings.cacheEnabled && routePlan.settings.translationCacheEnabled,
        maxEntries: routePlan.settings.maxCacheEntries,
      },
    },
  );

  logger.info("Translation pipeline completed", {
    status: result.status,
    provider: result.provider,
    translatedNodes: result.translatedNodes,
    cacheHits: result.cacheHits,
    cacheMisses: result.cacheMisses,
    durationMs: Math.round(performance.now() - translationStartedAt),
  });

  return result;
}
