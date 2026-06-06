import { applyDomTranslations } from "./apply-dom-translations";
import { assembleTranslationResult } from "./assemble-translation-result";
import { executeTranslationTexts } from "./execute-translation-texts";
import type { TranslationExecutionTextsResult } from "./execute-translation-texts";
import { planTranslationRoute } from "./plan-translation-route";
import type { PageTranslationDomSession } from "~/lib/domains/translation/dom/engine";
import { recordTranslationPerformanceSample } from "~/lib/support/shared/metrics";
import type {
  LatestRouteTrace,
  TranslationProgress,
  TranslationRequest,
  TranslationResult,
} from "~/lib/domains/translation/types";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import { createLogger } from "~/lib/support/shared/logger";
import type { TranslationExecutionPerformance } from "./execute-translation-texts";

const logger = createLogger("translation-pipeline");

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

function createEmptyExecutionPerformance(): TranslationExecutionPerformance {
  return {
    requestedTextCount: 0,
    uniqueTextCount: 0,
    providerTextCount: 0,
    batchCount: 0,
    providerCallCount: 0,
    cacheHits: 0,
    cacheMisses: 0,
    providerDurationMs: 0,
    cacheLookupDurationMs: 0,
  };
}

function mergeExecutionPerformance(
  current: TranslationExecutionPerformance | undefined,
  next: TranslationExecutionPerformance | undefined,
): TranslationExecutionPerformance {
  const left = current ?? createEmptyExecutionPerformance();
  const right = next ?? createEmptyExecutionPerformance();

  return {
    requestedTextCount: left.requestedTextCount + right.requestedTextCount,
    uniqueTextCount: left.uniqueTextCount + right.uniqueTextCount,
    providerTextCount: left.providerTextCount + right.providerTextCount,
    batchCount: left.batchCount + right.batchCount,
    providerCallCount: left.providerCallCount + right.providerCallCount,
    cacheHits: left.cacheHits + right.cacheHits,
    cacheMisses: left.cacheMisses + right.cacheMisses,
    providerDurationMs: left.providerDurationMs + right.providerDurationMs,
    cacheLookupDurationMs: left.cacheLookupDurationMs + right.cacheLookupDurationMs,
  };
}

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
    performance: mergeExecutionPerformance(current.performance, next.performance),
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

  const startedAt = new Date().toISOString();
  const pipelineStartedAt = nowMs();
  const routePlanningStartedAt = pipelineStartedAt;
  const routePlan = await planTranslationRoute(input, {
    allowedProviderIds: options.allowedProviderIds,
  });
  const routePlanningDurationMs = nowMs() - routePlanningStartedAt;
  logger.info("Translation route planned", {
    activeProvider: routePlan.activeProvider.providerId,
    activeTransport: routePlan.activeProvider.providerContext.transport,
    activeModel: routePlan.activeProvider.providerContext.model || "(none)",
    targetLanguage: input.targetLanguage,
    sourceLanguage: input.sourceLanguage,
  });
  const rootElement = documentRef.body ?? documentRef.documentElement;

  if (!rootElement) {
    logger.warn("Translation pipeline aborted: no root element");
    const completedAt = new Date().toISOString();
    const totalDurationMs = nowMs() - pipelineStartedAt;
    const latestRouteTrace: LatestRouteTrace = {
      requestedSourceLanguage: input.sourceLanguage,
      requestedTargetLanguage: input.targetLanguage,
      selectedProvider: routePlan.activeProvider.providerId,
      selectedTransport: routePlan.activeProvider.providerContext.transport,
      selectedProviderVariant: routePlan.activeProvider.providerVariant,
      selectionReason: routePlan.activeProvider.selectionReason,
      attempts: routePlan.activeProvider.attempts.map((attempt) => ({ ...attempt })),
      cacheHits: 0,
      cacheMisses: 0,
      fallbackTriggered: false,
      domTranslationState: "idle",
      outcome: "translation-failed",
      detail: "The page does not expose a translatable root element.",
      updatedAt: new Date().toISOString(),
    };

    if (routePlan.settings.performanceTracingEnabled) {
      recordTranslationPerformanceSample({
        siteHost: resolveSiteHost(window.location.href),
        startedAt,
        completedAt,
        status: "failed",
        sourceLanguage: input.sourceLanguage,
        targetLanguage: input.targetLanguage,
        providerId: routePlan.activeProvider.providerId,
        providerVariant: routePlan.activeProvider.providerVariant,
        transport: routePlan.activeProvider.providerContext.transport,
        translatedNodes: 0,
        requestedTextCount: 0,
        uniqueTextCount: 0,
        providerTextCount: 0,
        batchCount: 0,
        providerCallCount: 0,
        cacheHits: 0,
        cacheMisses: 0,
        totalDurationMs,
        routePlanningDurationMs,
        domTranslationDurationMs: 0,
        providerDurationMs: 0,
        cacheLookupDurationMs: 0,
        cacheWriteDurationMs: 0,
        failureReason: "The page does not expose a translatable root element.",
      });
    }

    return {
      status: "failed",
      provider: routePlan.activeProvider.providerId,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      translatedNodes: 0,
      mutations: [],
      selectionReason: `${routePlan.activeProvider.selectionReason} The page does not expose a translatable root element.`,
      cacheHits: 0,
      cacheMisses: 0,
      latestRouteTrace,
      attemptedProviders: latestRouteTrace.attempts.map((attempt) => ({ ...attempt })),
    };
  }

  const translationStartedAt = pipelineStartedAt;
  let executionResult: TranslationExecutionTextsResult | undefined;
  let providerFailureReason: string | undefined;

  const domTranslationStartedAt = nowMs();
  const domTranslationResult = await applyDomTranslations(
    rootElement,
    async (texts) => {
      if (providerFailureReason) {
        return new Map();
      }

      logger.info("Translating extracted texts", {
        textCount: texts.length,
        texts: texts.map((t) => t.slice(0, 80)),
      });
      const batchExecutionResult = await executeTranslationTexts(routePlan, texts, {
        url: window.location.href,
        enabled: routePlan.settings.cacheEnabled && routePlan.settings.translationCacheEnabled,
        maxEntries: routePlan.settings.maxCacheEntries,
      });
      executionResult = mergeTranslationExecutionResults(executionResult, batchExecutionResult);
      providerFailureReason = batchExecutionResult.primaryFailureReason;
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
  const domTranslationDurationMs = nowMs() - domTranslationStartedAt;

  const finalizedExecutionResult =
    executionResult ??
    ({
      selectedCandidate: routePlan.activeProvider,
      translations: new Map(),
      cacheHits: 0,
      cacheMisses: 0,
      attemptedProviders: routePlan.activeProvider.attempts.map((attempt) => ({ ...attempt })),
      selectionReason: routePlan.activeProvider.selectionReason,
      fallbackTriggered: false,
      pendingCacheWrites: [],
      performance: createEmptyExecutionPerformance(),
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
      performance: {
        startedAt,
        routePlanningDurationMs,
        domTranslationDurationMs,
        totalDurationMs: nowMs() - pipelineStartedAt,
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
