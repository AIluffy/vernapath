import { Scheduler, SchedulerWithCache } from "anylang/esm/scheduling";
import type { TranslatorInstanceMembers } from "anylang/esm/translators/Translator";
import type { ICache } from "anylang/esm/utils/cache";
import type {
  TranslationBatchRequest,
  TranslationProviderContext,
} from "~/lib/domains/translation-runtime";
import { reportSuppressedError } from "~/lib/support/shared/errors";

type AnylangBatchExecutor = (
  translator: TranslatorInstanceMembers,
  request: TranslationBatchRequest,
  context?: TranslationProviderContext,
) => Promise<string[]>;

interface CreateAnylangSchedulerBatchExecutorOptions {
  createProviderVariant: (
    request: TranslationBatchRequest,
    context?: TranslationProviderContext,
  ) => string;
}

const schedulerCacheStore = new Map<string, string>();

function createCacheKey(namespace: string, text: string, from: string, to: string): string {
  return [namespace, from, to, text].join("::");
}

function createSchedulerCache(namespace: string): ICache {
  return {
    async get(text, from, to) {
      return schedulerCacheStore.get(createCacheKey(namespace, text, from, to)) ?? null;
    },
    async set(text, translatedText, from, to) {
      schedulerCacheStore.set(createCacheKey(namespace, text, from, to), translatedText);
    },
    async clear() {
      for (const key of Array.from(schedulerCacheStore.keys())) {
        if (key.startsWith(`${namespace}::`)) {
          schedulerCacheStore.delete(key);
        }
      }
    },
  };
}

export function createAnylangSchedulerBatchExecutor(
  options: CreateAnylangSchedulerBatchExecutorOptions,
): AnylangBatchExecutor {
  return async (translator, request, context) => {
    const providerVariant = options.createProviderVariant(request, context);
    const sourceLanguage = request.sourceLanguage?.trim() || "auto";
    const scheduler = new SchedulerWithCache(
      new Scheduler(translator, {
        translatePoolDelay: 20,
        taskBatchHandleDelay: 10,
        chunkSizeForInstantTranslate: 6,
        directTranslateLength: null,
        isAllowDirectTranslateBadChunks: false,
      }),
      createSchedulerCache(providerVariant),
    );

    const results = await Promise.allSettled(
      request.texts.map((text) =>
        scheduler.translate(text, sourceLanguage, request.targetLanguage, {
          context: `${providerVariant}:${request.targetLanguage}`,
          directTranslate: false,
          priority: 1,
        }),
      ),
    );

    return results.map((result, index) => {
      if (result.status === "fulfilled") {
        return result.value;
      }

      const text = request.texts[index] ?? "";
      reportSuppressedError("anylang-scheduler", "Failed to translate batch item.", result.reason, {
        providerVariant,
        index,
        targetLanguage: request.targetLanguage,
      });
      return text;
    });
  };
}
