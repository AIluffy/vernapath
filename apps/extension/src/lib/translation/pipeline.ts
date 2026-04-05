import { resolveTranslationProviderRoute } from "~/lib/translation/router";
import {
  getTranslationProviderById,
  getTranslationProviderVariant,
  isAnylangTranslationProvider,
  type TranslationProviderId,
} from "~/lib/translation/providers/base";
import type { TranslationRequest, TranslationResult } from "~/lib/translation/types";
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
  let providerId = route.providerId;
  let providerContext = route.providerContext;
  let selectionReason = route.reason;
  let attemptedProviders = [...route.attempts];
  const domEngine = createDomTranslatorEngine();
  const translationStartedAt = performance.now();
  const translationMap = new Map<string, string>();
  let cacheHits = 0;
  let cacheMisses = 0;
  let usedOffscreen = false;

  if (!rootElement) {
    return {
      status: "failed",
      provider: providerId,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      translatedNodes: 0,
      mutations: [],
      selectionReason: `${selectionReason} The page does not expose a translatable root element.`,
      cacheHits,
      cacheMisses,
      usedOffscreen,
      attemptedProviders: attemptedProviders.map((attempt) => ({
        providerId: attempt.providerId,
        state: attempt.status,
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

    const provider = getTranslationProviderById(providerId);
    if (!provider) {
      throw new Error(`Missing translation provider ${providerId}`);
    }

    const canBatchTranslate = Boolean(provider.translateBatch) && candidateTexts.length > 1;
    const shouldUseOffscreenBatch =
      canBatchTranslate &&
      (provider.meta.transport === "browser-direct" ||
        isAnylangTranslationProvider(providerId) ||
        candidateTexts.length >= 8);

    if (shouldUseOffscreenBatch) {
      const result = await requestOffscreenTask({
        task: "translation.batch",
        providerId,
        sourceLanguage: input.sourceLanguage,
        targetLanguage: input.targetLanguage,
        texts: candidateTexts,
        providerContext,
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
        providerId,
        {
          sourceLanguage: input.sourceLanguage,
          targetLanguage: input.targetLanguage,
          texts: candidateTexts,
        },
        providerContext,
      );

      candidateTexts.forEach((text, index) => {
        translationMap.set(text, translatedTexts[index] ?? text);
      });
      return;
    }

    for (const originalText of candidateTexts) {
      const translatedText = await translateWithManagedTranslationProvider(
        providerId,
        {
          sourceLanguage: input.sourceLanguage,
          targetLanguage: input.targetLanguage,
          text: originalText,
        },
        providerContext,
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
      const failedProviderId = providerId;
      logger.warn("Primary translation provider failed, attempting fast fallback", {
        providerId,
        error: failureReason,
      });
      incrementMetric("translation.provider.fast-fallback", 1);

      const fallbackRoute = await resolveTranslationProviderRoute(input, {
        settings,
        sourceLanguage: input.sourceLanguage,
        targetLanguage: input.targetLanguage,
        excludedProviderIds: [providerId],
        allowedProviderIds: options.allowedProviderIds,
      });

      providerId = fallbackRoute.providerId;
      providerContext = fallbackRoute.providerContext;
      selectionReason = `${route.reason} Fast fallback engaged after ${failedProviderId} failed: ${failureReason}. ${fallbackRoute.reason}`;
      attemptedProviders = [
        ...markPrimaryAttemptFailed(route.attempts, failedProviderId, failureReason),
        ...markFallbackAttempts(fallbackRoute.attempts),
      ];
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

    const providerVariant = getTranslationProviderVariant(providerId, providerContext);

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
              providerId,
              providerVariant,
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
      const activeProviderVariant = getTranslationProviderVariant(providerId, providerContext);

      for (const originalText of pendingTexts) {
        const translatedText = translationMap.get(originalText);
        if (!translatedText) {
          continue;
        }

        await setCachedTranslationResult(
          window.location.href,
          originalText,
          input.targetLanguage,
          providerId,
          activeProviderVariant,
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

  return {
    status: domTranslationResult.translatedNodes > 0 ? "success" : "failed",
    provider: providerId,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    translatedNodes: domTranslationResult.translatedNodes,
    mutations: domTranslationResult.mutations,
    selectionReason,
    cacheHits,
    cacheMisses,
    usedOffscreen,
    attemptedProviders: attemptedProviders.map((attempt) => ({
      providerId: attempt.providerId,
      state: attempt.status,
      available: attempt.available,
      pairSupported: attempt.pairSupported,
      reasonCode: attempt.reasonCode,
      stage: attempt.stage,
      reason: attempt.reason,
    })),
  };
}
