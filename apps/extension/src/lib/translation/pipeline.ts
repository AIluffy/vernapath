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
import {
  translateBatchWithManagedTranslationProvider,
  translateWithManagedTranslationProvider,
} from "~/lib/translation/provider-status";

const logger = createLogger("translation-pipeline");

const BLOCKED_PARENT_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEXTAREA",
  "INPUT",
  "SELECT",
  "OPTION",
]);

function shouldTranslateNode(node: Text): boolean {
  const parent = node.parentElement;
  if (!parent || BLOCKED_PARENT_TAGS.has(parent.tagName)) {
    return false;
  }

  if (parent.closest("page-language-switcher-root")) {
    return false;
  }

  const text = normalizeWhitespace(node.textContent ?? "");
  return text.length >= 3 && text.length <= 160;
}

function collectTextNodes(documentRef: Document, maxNodes: number): Text[] {
  const walker = documentRef.createTreeWalker(documentRef.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return shouldTranslateNode(node as Text)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });

  const nodes: Text[] = [];

  while (nodes.length < maxNodes) {
    const node = walker.nextNode();
    if (!node) {
      break;
    }

    nodes.push(node as Text);
  }

  return nodes;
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
  let providerId = route.providerId;
  let providerContext = route.providerContext;
  let selectionReason = route.reason;
  let attemptedProviders = [...route.attempts];
  const nodes = collectTextNodes(documentRef, input.maxNodes ?? 24);
  const mutations: TranslationResult["mutations"] = [];
  const translationStartedAt = performance.now();
  const translationMap = new Map<string, string>();
  let cacheHits = 0;
  let cacheMisses = 0;
  let usedOffscreen = false;

  const uniqueTexts = Array.from(
    new Set(nodes.map((node) => normalizeWhitespace(node.textContent ?? "")).filter(Boolean)),
  );

  for (const originalText of uniqueTexts) {
    const providerVariant = getTranslationProviderVariant(providerId, providerContext);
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

  try {
    await translateTexts(pendingTexts);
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
    await translateTexts(pendingTexts);
  }

  for (const node of nodes) {
    const originalText = normalizeWhitespace(node.textContent ?? "");
    if (!originalText) {
      continue;
    }

    const translatedText = translationMap.get(originalText);
    if (!translatedText) {
      continue;
    }

    if (settings.cacheEnabled && settings.translationCacheEnabled) {
      const providerVariant = getTranslationProviderVariant(providerId, providerContext);
      await setCachedTranslationResult(
        window.location.href,
        originalText,
        input.targetLanguage,
        providerId,
        providerVariant,
        translatedText,
        settings.maxCacheEntries,
      );
    }

    node.textContent = translatedText;
    mutations.push({
      originalText,
      translatedText,
    });
  }

  recordDuration("translation.fallback.duration", performance.now() - translationStartedAt);

  return {
    status: mutations.length > 0 ? "success" : "failed",
    provider: providerId,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    translatedNodes: mutations.length,
    mutations,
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
