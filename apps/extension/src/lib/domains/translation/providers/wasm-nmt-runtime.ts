import type {
  TranslationLanguagePair,
  TranslationProviderContext,
} from "~/lib/domains/translation-runtime/index.js";
import {
  getStoredWasmNmtRuntimeState,
  setStoredWasmNmtRuntimeState,
} from "~/lib/platform/storage/state";
import { areLocalesEquivalent } from "~/lib/domains/language/normalization/locale-matcher";
import { clearCachedBuffers } from "./wasm-nmt-model-cache";
import {
  DEFAULT_WASM_NMT_REGISTRY_URL,
  dedupePairs,
  getBergamotPairKey,
  normalizeRegistryUrl,
  normalizeSupportedPair,
  toBergamotPair,
  toDisplayLocale,
  toModelLocale,
} from "./wasm-nmt-registry";
import {
  ExtensionBergamotBacking,
  parseBergamotWorkerResponses,
  resolveWorkerUrl,
} from "./wasm-nmt-worker";
import type {
  BergamotLoadedWorker,
  BergamotRuntimeOptions,
  StoredWasmNmtRuntimeState,
  TranslateBatchOptions,
} from "./wasm-nmt-types";

export type { StoredWasmNmtRuntimeState } from "./wasm-nmt-types";

let runtimeState: StoredWasmNmtRuntimeState = createDefaultRuntimeState(
  DEFAULT_WASM_NMT_REGISTRY_URL,
);
let backingTask: Promise<ExtensionBergamotBacking> | null = null;
let translationWorkerTask: Promise<BergamotLoadedWorker> | null = null;
const workerModelTasks = new Map<string, Promise<void>>();

function createDefaultRuntimeState(registryUrl: string): StoredWasmNmtRuntimeState {
  return {
    state: supportsWasmRuntime() ? "download-required" : "unsupported",
    supportedLanguagePairs: [],
    cachedLanguagePairs: [],
    registryUrl,
    updatedAt: new Date().toISOString(),
  };
}

function supportsWasmRuntime(): boolean {
  return (
    typeof WebAssembly !== "undefined" &&
    typeof TextEncoder !== "undefined" &&
    typeof TextDecoder !== "undefined" &&
    typeof URL !== "undefined"
  );
}

function isPairCached(pair: TranslationLanguagePair): boolean {
  return runtimeState.cachedLanguagePairs.some(
    (candidate) =>
      areLocalesEquivalent(candidate.source, pair.source) &&
      areLocalesEquivalent(candidate.target, pair.target),
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function persistRuntimeState(
  patch: Partial<StoredWasmNmtRuntimeState> = {},
): Promise<StoredWasmNmtRuntimeState> {
  runtimeState = {
    ...runtimeState,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  await setStoredWasmNmtRuntimeState(runtimeState);
  return runtimeState;
}

async function loadStoredRuntimeState(registryUrl = DEFAULT_WASM_NMT_REGISTRY_URL): Promise<void> {
  const storedState = await getStoredWasmNmtRuntimeState();
  if (!storedState) {
    runtimeState = createDefaultRuntimeState(registryUrl);
    return;
  }

  runtimeState = {
    ...storedState,
    state: supportsWasmRuntime() ? storedState.state : "unsupported",
    registryUrl: normalizeRegistryUrl(storedState.registryUrl || registryUrl),
    supportedLanguagePairs: dedupePairs(storedState.supportedLanguagePairs ?? []),
    cachedLanguagePairs: dedupePairs(storedState.cachedLanguagePairs ?? []),
    updatedAt: storedState.updatedAt ?? new Date().toISOString(),
  };
}

function resolveRuntimeOptions(context?: TranslationProviderContext): BergamotRuntimeOptions {
  return {
    registryUrl: normalizeRegistryUrl(context?.registryUrl),
    workerUrl: resolveWorkerUrl(),
  };
}

async function getBacking(context?: TranslationProviderContext): Promise<ExtensionBergamotBacking> {
  const options = resolveRuntimeOptions(context);
  if (!backingTask || runtimeState.registryUrl !== options.registryUrl) {
    void translationWorkerTask?.then(({ worker }) => worker.terminate()).catch(() => undefined);
    translationWorkerTask = null;
    workerModelTasks.clear();
    backingTask = (async () => {
      await loadStoredRuntimeState(options.registryUrl);
      return new ExtensionBergamotBacking(options, async (patch) => {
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

async function ensureWorkerTranslationModel(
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

async function translateWithWorker(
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

async function ensureRegistryLoaded(
  context?: TranslationProviderContext,
): Promise<StoredWasmNmtRuntimeState> {
  await loadStoredRuntimeState(normalizeRegistryUrl(context?.registryUrl));
  if (!supportsWasmRuntime()) {
    return persistRuntimeState({
      state: "unsupported",
      registryUrl: normalizeRegistryUrl(context?.registryUrl),
      supportedLanguagePairs: [],
      cachedLanguagePairs: [],
    });
  }

  const backing = await getBacking(context);
  const entries = await backing.loadModelRegistery();
  return persistRuntimeState({
    state:
      runtimeState.cachedLanguagePairs.length > 0
        ? "ready"
        : entries.length > 0
          ? "download-required"
          : "unsupported",
    supportedLanguagePairs: dedupePairs(
      entries.map((entry) => normalizeSupportedPair({ source: entry.from, target: entry.to })),
    ),
    registryUrl: normalizeRegistryUrl(context?.registryUrl),
  });
}

function resolveModelPair(
  sourceLanguage: string | undefined,
  targetLanguage: string,
): TranslationLanguagePair | null {
  const availableSources = Array.from(
    new Set(runtimeState.supportedLanguagePairs.map((pair) => pair.source)),
  );
  const availableTargets = Array.from(
    new Set(runtimeState.supportedLanguagePairs.map((pair) => pair.target)),
  );
  const resolvedTarget = toModelLocale(targetLanguage, availableTargets);
  if (!resolvedTarget) {
    return null;
  }

  if (!sourceLanguage || sourceLanguage === "auto") {
    const matchingTargetPair = runtimeState.supportedLanguagePairs.find((pair) =>
      areLocalesEquivalent(pair.target, toDisplayLocale(resolvedTarget)),
    );
    return matchingTargetPair
      ? {
          source: matchingTargetPair.source,
          target: toDisplayLocale(resolvedTarget),
        }
      : null;
  }

  const resolvedSource = toModelLocale(sourceLanguage, availableSources);
  if (!resolvedSource) {
    return null;
  }

  const exactPair = runtimeState.supportedLanguagePairs.find(
    (pair) =>
      areLocalesEquivalent(pair.source, toDisplayLocale(resolvedSource)) &&
      areLocalesEquivalent(pair.target, toDisplayLocale(resolvedTarget)),
  );
  if (!exactPair) {
    return null;
  }

  return {
    source: toDisplayLocale(resolvedSource),
    target: toDisplayLocale(resolvedTarget),
  };
}

async function resolveRuntimePair(
  options: TranslateBatchOptions,
  context?: TranslationProviderContext,
): Promise<TranslationLanguagePair> {
  await ensureRegistryLoaded(context);
  const pair = resolveModelPair(options.sourceLanguage, options.targetLanguage);
  if (!pair) {
    throw new Error(
      `WASM NMT does not support ${options.sourceLanguage ?? "auto"} -> ${options.targetLanguage}`,
    );
  }

  return pair;
}

async function persistRuntimeError(
  error: unknown,
  activePair?: TranslationLanguagePair,
): Promise<StoredWasmNmtRuntimeState> {
  return persistRuntimeState({
    state: "error",
    activePair,
    lastError: getErrorMessage(error),
    progress: undefined,
    progressLabel: undefined,
  });
}

async function markPairReady(pair: TranslationLanguagePair): Promise<StoredWasmNmtRuntimeState> {
  return persistRuntimeState({
    state: "ready",
    initializedAt: runtimeState.initializedAt ?? new Date().toISOString(),
    cachedLanguagePairs: dedupePairs([...runtimeState.cachedLanguagePairs, pair]),
    activePair: pair,
    progress: undefined,
    progressLabel: undefined,
    lastError: undefined,
  });
}

async function preparePairForTranslation(
  pair: TranslationLanguagePair,
  progressLabel: string,
): Promise<void> {
  await persistRuntimeState({
    state: isPairCached(pair) ? "initializing" : "downloading",
    activePair: pair,
    progress: isPairCached(pair) ? undefined : 0,
    progressLabel,
  });
}

export async function getRuntimeState(
  context?: TranslationProviderContext,
): Promise<StoredWasmNmtRuntimeState> {
  return ensureRegistryLoaded(context);
}

export async function ensureInitialized(
  context?: TranslationProviderContext,
): Promise<StoredWasmNmtRuntimeState> {
  const registryState = await ensureRegistryLoaded(context);
  if (registryState.state === "unsupported") {
    return registryState;
  }

  if (context?.targetLanguage) {
    return preloadLanguagePair(
      {
        sourceLanguage: context.sourceLanguage,
        targetLanguage: context.targetLanguage,
      },
      context,
    );
  }

  await getBacking(context);
  return persistRuntimeState({
    state: runtimeState.cachedLanguagePairs.length > 0 ? "ready" : "download-required",
    progress: undefined,
    progressLabel: undefined,
  });
}

export async function supportsPair(
  sourceLanguage: string | undefined,
  targetLanguage: string,
  context?: TranslationProviderContext,
): Promise<boolean> {
  await ensureRegistryLoaded(context);
  return resolveModelPair(sourceLanguage, targetLanguage) !== null;
}

export async function preloadLanguagePair(
  options: TranslateBatchOptions,
  context?: TranslationProviderContext,
): Promise<StoredWasmNmtRuntimeState> {
  let pair: TranslationLanguagePair | undefined;
  try {
    pair = await resolveRuntimePair(options, context);
    await preparePairForTranslation(
      pair,
      `Loading Bergamot model assets for ${pair.source} -> ${pair.target}.`,
    );

    if (!isPairCached(pair)) {
      const backing = await getBacking(context);
      await backing.loadTranslationModel(toBergamotPair(pair));
    }

    return markPairReady(pair);
  } catch (error: unknown) {
    await persistRuntimeError(error, pair);
    throw error;
  }
}

export async function clearRuntimeCaches(): Promise<StoredWasmNmtRuntimeState> {
  const loadedWorker = await translationWorkerTask?.catch(() => null);
  loadedWorker?.worker.terminate();
  translationWorkerTask = null;
  workerModelTasks.clear();
  backingTask = null;
  await clearCachedBuffers();
  return persistRuntimeState({
    state: supportsWasmRuntime() ? "download-required" : "unsupported",
    cachedLanguagePairs: [],
    activePair: undefined,
    progress: undefined,
    progressLabel: undefined,
  });
}

export async function translateText(
  text: string,
  options: TranslateBatchOptions,
  context?: TranslationProviderContext,
): Promise<string> {
  let pair: TranslationLanguagePair | undefined;
  try {
    pair = await resolveRuntimePair(options, context);
    await preparePairForTranslation(
      pair,
      `Loading Bergamot translation model for ${pair.source} -> ${pair.target}.`,
    );

    const [translatedText] = await translateWithWorker([text], pair, context);

    await markPairReady(pair);
    return translatedText ?? text;
  } catch (error: unknown) {
    await persistRuntimeError(error, pair);
    throw error;
  }
}

export async function translateBatch(
  texts: string[],
  options: TranslateBatchOptions,
  context?: TranslationProviderContext,
): Promise<string[]> {
  let pair: TranslationLanguagePair | undefined;
  try {
    pair = await resolveRuntimePair(options, context);
    await preparePairForTranslation(
      pair,
      `Loading Bergamot batch translation model for ${pair.source} -> ${pair.target}.`,
    );

    const translatedTexts = await translateWithWorker(texts, pair, context);

    await markPairReady(pair);
    return translatedTexts;
  } catch (error: unknown) {
    await persistRuntimeError(error, pair);
    throw error;
  }
}
