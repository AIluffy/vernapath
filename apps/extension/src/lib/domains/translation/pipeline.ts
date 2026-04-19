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
  TranslationRequest,
  TranslationResult,
} from "~/lib/domains/translation/types";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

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

  const routePlan = await planTranslationRoute(input, {
    allowedProviderIds: options.allowedProviderIds,
  });
  const rootElement = documentRef.body ?? documentRef.documentElement;

  if (!rootElement) {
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
      executionResult = await executeTexts(routePlan, texts, {
        url: window.location.href,
        enabled: routePlan.settings.cacheEnabled && routePlan.settings.translationCacheEnabled,
        maxEntries: routePlan.settings.maxCacheEntries,
      });
      return executionResult.translations;
    },
    {
      maxNodes: input.maxNodes ?? 24,
      lazy: options.lazy,
      persistent: options.persistent,
      onSession: options.onSession,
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

  return assembleTranslationResult(routePlan, finalizedExecutionResult, domTranslationResult, {
    persistent: options.persistent,
    translationStartedAt,
    cacheContext: {
      url: window.location.href,
      enabled: routePlan.settings.cacheEnabled && routePlan.settings.translationCacheEnabled,
      maxEntries: routePlan.settings.maxCacheEntries,
    },
  });
}
