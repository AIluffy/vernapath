import type {
  TranslationLanguagePair,
  TranslationProviderContext,
} from "~/lib/domains/translation-runtime/index.js";
import { clearCachedBuffers } from "./wasm-nmt-model-cache";
import { getBergamotPairKey, normalizeRegistryUrl, toBergamotPair } from "./wasm-nmt-registry";
import {
  ExtensionBergamotBacking,
  parseBergamotWorkerResponses,
  resolveWorkerUrl,
} from "./wasm-nmt-worker";
import {
  getRuntimeStateValue,
  loadStoredRuntimeState,
  persistRuntimeState,
} from "./wasm-nmt-runtime-state";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import type { BergamotLoadedWorker, BergamotRuntimeOptions } from "./wasm-nmt-types";

let backingTask: Promise<ExtensionBergamotBacking> | null = null;
let translationWorkerTask: Promise<BergamotLoadedWorker> | null = null;
const workerModelTasks = new Map<string, Promise<void>>();

function resolveRuntimeOptions(context?: TranslationProviderContext): BergamotRuntimeOptions {
  return {
    registryUrl: normalizeRegistryUrl(context?.registryUrl),
    workerUrl: resolveWorkerUrl(),
    workerCallTimeoutMs: context?.timeoutMs,
  };
}

export async function getBacking(
  context?: TranslationProviderContext,
): Promise<ExtensionBergamotBacking> {
  const options = resolveRuntimeOptions(context);
  if (!backingTask || getRuntimeStateValue().registryUrl !== options.registryUrl) {
    void translationWorkerTask
      ?.then(({ worker }) => worker.terminate())
      .catch((error: unknown) => {
        reportSuppressedError("wasm-nmt-runtime", "Failed to terminate stale worker.", error, {
          registryUrl: options.registryUrl,
        });
      });
    translationWorkerTask = null;
    workerModelTasks.clear();
    backingTask = (async () => {
      await loadStoredRuntimeState(options.registryUrl);
      return new ExtensionBergamotBacking(options, async (patch) => {
        const runtimeState = getRuntimeStateValue();
        await persistRuntimeState({
          ...patch,
          registryUrl: options.registryUrl,
          supportedLanguagePairs:
            patch.supportedLanguagePairs ?? runtimeState.supportedLanguagePairs,
          cachedLanguagePairs: patch.cachedLanguagePairs ?? runtimeState.cachedLanguagePairs,
        });
      });
    })();
  }

  return backingTask;
}

async function getTranslationWorker(
  context?: TranslationProviderContext,
): Promise<BergamotLoadedWorker> {
  translationWorkerTask ??= getBacking(context).then((backing) => backing.loadWorker());
  return translationWorkerTask;
}

export async function ensureWorkerTranslationModel(
  pair: { from: string; to: string },
  context?: TranslationProviderContext,
): Promise<void> {
  const key = getBergamotPairKey(pair);
  const existingTask = workerModelTasks.get(key);
  if (existingTask) {
    return existingTask;
  }

  const task = (async () => {
    const [backing, loadedWorker] = await Promise.all([
      getBacking(context),
      getTranslationWorker(context),
    ]);
    const hasTranslationModel = await loadedWorker.exports.hasTranslationModel(pair);
    if (hasTranslationModel) {
      return;
    }

    const buffers = await backing.loadTranslationModel(pair);
    await loadedWorker.exports.loadTranslationModel(pair, buffers);
  })();
  workerModelTasks.set(key, task);

  try {
    await task;
  } catch (error: unknown) {
    workerModelTasks.delete(key);
    throw error;
  }
}

export async function translateWithWorker(
  texts: readonly string[],
  pair: TranslationLanguagePair,
  context?: TranslationProviderContext,
): Promise<string[]> {
  const bergamotPair = toBergamotPair(pair);
  await ensureWorkerTranslationModel(bergamotPair, context);
  const loadedWorker = await getTranslationWorker(context);
  const responses = await loadedWorker.exports.translate({
    models: [bergamotPair],
    texts: texts.map((text) => ({
      text,
      html: false,
      qualityScores: false,
    })),
  });

  return parseBergamotWorkerResponses(responses, texts);
}

export async function clearWasmNmtWorkerCaches(): Promise<void> {
  const loadedWorker = await translationWorkerTask?.catch((error: unknown) => {
    reportSuppressedError(
      "wasm-nmt-runtime",
      "Failed to settle worker before clearing cache.",
      error,
    );
    return null;
  });
  loadedWorker?.worker.terminate();
  translationWorkerTask = null;
  workerModelTasks.clear();
  backingTask = null;
  await clearCachedBuffers();
}
