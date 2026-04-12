import { resolveTranslationProviderRoute } from "~/lib/translation/router";
import {
  getTranslationProviderById,
  getTranslationProviderVariant,
  isAnylangTranslationProvider,
  type TranslationProviderContext,
  type TranslationProviderId,
} from "~/lib/translation/providers/base";
import type {
  LatestRouteTrace,
  TranslationRequest,
  TranslationResult,
} from "~/lib/translation/types";
import { normalizeWhitespace } from "~/utils";
import { getSettings } from "~/lib/storage/settings";
import { getCachedTranslationResult, setCachedTranslationResult } from "~/lib/translation/cache";
import { requestOffscreenTask } from "~/lib/messaging/rpc";
import { createLogger } from "~/lib/shared/logger";
import { incrementMetric, recordDuration } from "~/lib/shared/metrics";
import { createDomTranslatorEngine } from "~/lib/translation/dom/domtranslator-engine";
import type { PageTranslationDomSession } from "~/lib/translation/dom/engine";
import {
  translateBatchWithManagedTranslationProvider,
  translateWithManagedTranslationProvider,
} from "~/lib/translation/provider-status";

const logger = createLogger("translation-pipeline");

interface RoutedTranslationContext {
  providerId: string;
  providerContext: TranslationProviderContext;
  providerVariant: string;
}

function createRoutedTranslationContext(
  providerId: string,
  providerContext: TranslationProviderContext,
): RoutedTranslationContext {
  return {
    providerId,
    providerContext: { ...providerContext },
    providerVariant: getTranslationProviderVariant(providerId, providerContext),
  };
}

function markPrimaryAttemptFailed(
  attempts: Awaited<ReturnType<typeof resolveTranslationProviderRoute>>["attempts"],
  failedProviderId: string,
  failureReason: string,
) {
  return attempts.map((attempt) =>
    attempt.providerId === failedProviderId && attempt.reasonCode === "selected"
      ? {
          ...attempt,
          reasonCode: "failed" as const,
          stage: "fallback" as const,
          reason: `${attempt.reason} Primary translation failed: ${failureReason}`,
        }
      : attempt,
  );
}

function markFallbackAttempts(
  attempts: Awaited<ReturnType<typeof resolveTranslationProviderRoute>>["attempts"],
) {
  return attempts.map((attempt) => ({
    ...attempt,
    stage: "fallback" as const,
    reasonCode:
      attempt.reasonCode === "selected" ? ("fallback-selected" as const) : attempt.reasonCode,
    reason:
      attempt.reasonCode === "selected"
        ? `${attempt.reason} Selected as fast fallback after the primary provider failed.`
        : attempt.reason,
  }));
}

export async function runTranslationPipeline(
  input: TranslationRequest,
  documentRef: Document = document,
  options: {
    allowedProviderIds?: TranslationProviderId[];
    persistent?: boolean;
    lazy?: boolean;
    onSession?: (session: PageTranslationDomSession) => void;
  } = {},
): Promise<TranslationResult> {
  if (options.allowedProviderIds && options.allowedProviderIds.length === 0) {
    throw new Error("Enable at least one translation action in the debug whitelist.");
  }

  const settings = await getSettings();
  const route = await resolveTranslationProviderRoute(input, {
    settings,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    allowedProviderIds: options.allowedProviderIds,
  });
  const rootElement = documentRef.body ?? documentRef.documentElement;
  let routedContext = createRoutedTranslationContext(route.providerId, route.providerContext);
  let selectionReason = route.reason;
  let attemptedProviders = [...route.attempts];
  let latestRouteTrace: LatestRouteTrace = {
    requestedSourceLanguage: input.sourceLanguage,
    requestedTargetLanguage: input.targetLanguage,
    selectedProvider: routedContext.providerId,
    selectedTransport:
      routedContext.providerContext.transport ??
      getTranslationProviderById(routedContext.providerId)?.meta.transport,
    selectedProviderVariant: routedContext.providerVariant,
    selectionReason: route.reason,
    attempts: attemptedProviders.map((attempt) => ({ ...attempt })),
    fallbackTriggered: false,
    usedBatch: false,
    outcome: "route-selected",
    updatedAt: new Date().toISOString(),
  };
  const domEngine = createDomTranslatorEngine();
  const translationStartedAt = performance.now();
  const translationMap = new Map<string, string>();
  let cacheHits = 0;
  let cacheMisses = 0;
  let usedOffscreen = false;
  let usedBatch = false;

  if (!rootElement) {
    return {
      status: "failed",
      provider: routedContext.providerId,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      translatedNodes: 0,
      mutations: [],
      selectionReason: `${selectionReason} The page does not expose a translatable root element.`,
      cacheHits,
      cacheMisses,
      usedOffscreen,
      latestRouteTrace: {
        ...latestRouteTrace,
        cacheHits,
        cacheMisses,
        usedOffscreen,
        usedBatch,
        domTranslationState: "idle",
        outcome: "translation-failed",
        detail: "The page does not expose a translatable root element.",
        updatedAt: new Date().toISOString(),
      },
      attemptedProviders: attemptedProviders.map((attempt) => ({
        providerId: attempt.providerId,
        transport: attempt.transport,
        state: attempt.state,
        available: attempt.available,
        pairSupported: attempt.pairSupported,
        reasonCode: attempt.reasonCode,
        stage: attempt.stage,
        reason: attempt.reason,
      })),
    };
  }

  async function translateTexts(candidateTexts: string[]): Promise<void> {
    if (candidateTexts.length === 0) {
      return;
    }

    const provider = getTranslationProviderById(routedContext.providerId);
    if (!provider) {
      throw new Error(`Missing translation provider ${routedContext.providerId}`);
    }

    const canBatchTranslate = Boolean(provider.translateBatch) && candidateTexts.length > 1;
    usedBatch = usedBatch || canBatchTranslate;
    const shouldUseOffscreenBatch =
      canBatchTranslate &&
      (provider.meta.transport === "browser-direct" ||
        isAnylangTranslationProvider(routedContext.providerId) ||
        candidateTexts.length >= 8);

    if (shouldUseOffscreenBatch) {
      const result = await requestOffscreenTask({
        task: "translation.batch",
        providerId: routedContext.providerId,
        sourceLanguage: input.sourceLanguage,
        targetLanguage: input.targetLanguage,
        texts: candidateTexts,
        providerContext: routedContext.providerContext,
      });
      usedOffscreen = true;

      if (result.task === "translation.batch") {
        candidateTexts.forEach((text, index) => {
          translationMap.set(text, result.translatedTexts[index] ?? text);
        });
        return;
      }
    }

    if (canBatchTranslate) {
      const translatedTexts = await translateBatchWithManagedTranslationProvider(
        routedContext.providerId,
        {
          sourceLanguage: input.sourceLanguage,
          targetLanguage: input.targetLanguage,
          texts: candidateTexts,
        },
        routedContext.providerContext,
      );

      candidateTexts.forEach((text, index) => {
        translationMap.set(text, translatedTexts[index] ?? text);
      });
      return;
    }

    for (const originalText of candidateTexts) {
      const translatedText = await translateWithManagedTranslationProvider(
        routedContext.providerId,
        {
          sourceLanguage: input.sourceLanguage,
          targetLanguage: input.targetLanguage,
          text: originalText,
        },
        routedContext.providerContext,
      );
      translationMap.set(originalText, translatedText);
    }
  }

  async function translateTextsWithFastFallback(candidateTexts: string[]): Promise<void> {
    if (candidateTexts.length === 0) {
      return;
    }

    try {
      await translateTexts(candidateTexts);
    } catch (error: unknown) {
      const failureReason = error instanceof Error ? error.message : String(error);
      const failedProviderId = routedContext.providerId;
      logger.warn("Primary translation provider failed, attempting fast fallback", {
        providerId: routedContext.providerId,
        error: failureReason,
      });
      incrementMetric("translation.provider.fast-fallback", 1);

      const fallbackRoute = await resolveTranslationProviderRoute(input, {
        settings,
        sourceLanguage: input.sourceLanguage,
        targetLanguage: input.targetLanguage,
        excludedProviderIds: [routedContext.providerId],
        allowedProviderIds: options.allowedProviderIds,
      });

      routedContext = createRoutedTranslationContext(
        fallbackRoute.providerId,
        fallbackRoute.providerContext,
      );
      selectionReason = `${route.reason} Fast fallback engaged after ${failedProviderId} failed: ${failureReason}. ${fallbackRoute.reason}`;
      attemptedProviders = [
        ...markPrimaryAttemptFailed(route.attempts, failedProviderId, failureReason),
        ...markFallbackAttempts(fallbackRoute.attempts),
      ];
      latestRouteTrace = {
        ...latestRouteTrace,
        selectedProvider: fallbackRoute.providerId,
        selectedTransport:
          fallbackRoute.providerContext.transport ??
          getTranslationProviderById(fallbackRoute.providerId)?.meta.transport,
        selectedProviderVariant: routedContext.providerVariant,
        selectionReason,
        attempts: attemptedProviders.map((attempt) => ({ ...attempt })),
        fallbackTriggered: true,
        primaryFailureReason: failureReason,
        updatedAt: new Date().toISOString(),
      };
      await translateTexts(candidateTexts);
    }
  }

  async function resolveTranslations(candidateTexts: string[]): Promise<Map<string, string>> {
    const uniqueTexts = Array.from(
      new Set(candidateTexts.map((text) => normalizeWhitespace(text)).filter(Boolean)),
    );

    if (uniqueTexts.length === 0) {
      return new Map();
    }

    for (const originalText of uniqueTexts) {
      if (translationMap.has(originalText)) {
        continue;
      }

      const cached =
        settings.cacheEnabled && settings.translationCacheEnabled
          ? await getCachedTranslationResult(
              window.location.href,
              originalText,
              input.targetLanguage,
              routedContext.providerId,
              routedContext.providerVariant,
            )
          : { hit: false, entry: null };

      if (cached.hit && cached.entry) {
        translationMap.set(originalText, cached.entry.translatedText);
        cacheHits += 1;
        continue;
      }

      cacheMisses += 1;
    }

    const pendingTexts = uniqueTexts.filter((text) => !translationMap.has(text));
    await translateTextsWithFastFallback(pendingTexts);

    if (settings.cacheEnabled && settings.translationCacheEnabled) {
      for (const originalText of pendingTexts) {
        const translatedText = translationMap.get(originalText);
        if (!translatedText) {
          continue;
        }

        await setCachedTranslationResult(
          window.location.href,
          originalText,
          input.targetLanguage,
          routedContext.providerId,
          routedContext.providerVariant,
          translatedText,
          settings.maxCacheEntries,
        );
      }
    }

    return new Map(uniqueTexts.map((text) => [text, translationMap.get(text) ?? text]));
  }

  const domTranslationResult = await domEngine.translate({
    root: rootElement,
    maxNodes: input.maxNodes ?? 24,
    lazy: options.lazy,
    persistent: options.persistent,
    resolveTranslations,
  });
  options.onSession?.(domTranslationResult.session);

  recordDuration("translation.fallback.duration", performance.now() - translationStartedAt);
  const status = domTranslationResult.translatedNodes > 0 ? "success" : "failed";
  latestRouteTrace = {
    ...latestRouteTrace,
    cacheHits,
    cacheMisses,
    translatedNodes: domTranslationResult.translatedNodes,
    usedOffscreen,
    usedBatch,
    domTranslationState: status === "success" && options.persistent ? "translated" : "idle",
    outcome: status === "success" ? "translation-success" : "translation-failed",
    detail:
      status === "success"
        ? `Fallback translation applied ${domTranslationResult.translatedNodes} node mutations.`
        : "Fallback translation did not mutate any page nodes.",
    updatedAt: new Date().toISOString(),
  };

    return {
      status,
      provider: routedContext.providerId,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    translatedNodes: domTranslationResult.translatedNodes,
    mutations: domTranslationResult.mutations,
    selectionReason,
    cacheHits,
    cacheMisses,
    usedOffscreen,
    latestRouteTrace,
    attemptedProviders: attemptedProviders.map((attempt) => ({
      providerId: attempt.providerId,
      transport: attempt.transport,
      state: attempt.state,
      available: attempt.available,
      pairSupported: attempt.pairSupported,
      reasonCode: attempt.reasonCode,
      stage: attempt.stage,
      reason: attempt.reason,
    })),
  };
}
