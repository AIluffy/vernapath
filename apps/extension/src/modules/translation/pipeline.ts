import { isAiProviderId } from "~/modules/ai/capabilities";
import { translateWithAiUseCase } from "~/modules/ai/use-cases/translation";
import { resolveTranslationProviderRoute } from "~/modules/translation/router";
import { wasmNmtTranslationProvider } from "~/modules/translation/providers/wasm-nmt";
import type { TranslationRequest, TranslationResult } from "~/modules/translation/types";
import { normalizeWhitespace } from "~/modules/shared/utils";
import { getSettings } from "~/modules/storage/settings";
import {
  getCachedTranslationResult,
  setCachedTranslationResult,
} from "~/modules/translation/cache";
import { requestOffscreenTask } from "~/modules/messaging/rpc";
import { createLogger } from "~/modules/shared/logger";
import { incrementMetric, recordDuration } from "~/modules/shared/metrics";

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

export async function runTranslationPipeline(
  input: TranslationRequest,
  documentRef: Document = document,
): Promise<TranslationResult> {
  const settings = await getSettings();
  const route = await resolveTranslationProviderRoute(input, {
    settings,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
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
    const cached =
      settings.cacheEnabled && settings.translationCacheEnabled
        ? await getCachedTranslationResult(
            window.location.href,
            originalText,
            input.targetLanguage,
            providerId,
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

    if (providerId === "webllm" || providerId === "wasm-nmt" || candidateTexts.length >= 8) {
      const result = await requestOffscreenTask({
        task: "translation.batch",
        providerId,
        sourceLanguage: input.sourceLanguage,
        targetLanguage: input.targetLanguage,
        texts: candidateTexts,
      });
      usedOffscreen = true;

      if (result.task === "translation.batch") {
        candidateTexts.forEach((text, index) => {
          translationMap.set(text, result.translatedTexts[index] ?? text);
        });
        return;
      }
    }

    for (const originalText of candidateTexts) {
      const translatedText = isAiProviderId(providerId)
        ? (
            await translateWithAiUseCase(
              {
                sourceLang: input.sourceLanguage,
                targetLang: input.targetLanguage,
                text: originalText,
              },
              {
                preferredProviderIds: [providerId],
              },
            )
          ).text
        : await wasmNmtTranslationProvider.translate(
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
    logger.warn("Primary translation provider failed, attempting fast fallback", {
      providerId,
      error: error instanceof Error ? error.message : String(error),
    });
    incrementMetric("translation.provider.fast-fallback", 1);

    const fallbackRoute = await resolveTranslationProviderRoute(input, {
      settings,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      excludedProviderIds: [providerId],
    });

    providerId = fallbackRoute.providerId;
    providerContext = fallbackRoute.providerContext;
    selectionReason = `${route.reason} Fast fallback engaged: ${fallbackRoute.reason}`;
    attemptedProviders = [...route.attempts, ...fallbackRoute.attempts];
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
      await setCachedTranslationResult(
        window.location.href,
        originalText,
        input.targetLanguage,
        providerId,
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
      reason: attempt.reason,
    })),
  };
}
