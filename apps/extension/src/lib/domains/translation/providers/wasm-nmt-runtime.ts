import type {
  TranslationLanguagePair,
  TranslationProviderContext,
} from "~/lib/domains/translation-runtime/index.js";
import { areLocalesEquivalent } from "~/lib/domains/language/normalization/locale-matcher";
import {
  dedupePairs,
  normalizeRegistryUrl,
  normalizeSupportedPair,
  toBergamotPair,
  toDisplayLocale,
  toModelLocale,
} from "./wasm-nmt-registry";
import {
  getRuntimeStateValue,
  isPairCached,
  isPairLoaded,
  loadStoredRuntimeState,
  markPairReady,
  persistRuntimeError,
  persistRuntimeState,
  supportsWasmRuntime,
} from "./wasm-nmt-runtime-state";
import {
  clearWasmNmtWorkerCaches,
  ensureWorkerTranslationModel,
  getBacking,
  translateWithWorker,
} from "./wasm-nmt-runtime-worker";
import type { StoredWasmNmtRuntimeState, TranslateBatchOptions } from "./wasm-nmt-types";

export type { StoredWasmNmtRuntimeState } from "./wasm-nmt-types";

const RUNTIME_LOAD_STATE_STALE_MS = 10 * 60 * 1000;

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

  const runtimeStateBeforeRegistryLoad = getRuntimeStateValue();
  const backing = await getBacking(context);
  const entries = await backing.loadModelRegistery();
  const runtimeState = getRuntimeStateValue();
  const nextState = resolveRegistryLoadedState(
    runtimeState,
    entries.length > 0,
    runtimeStateBeforeRegistryLoad.updatedAt,
  );
  const recoveredStaleLoad =
    isRuntimeLoadInFlight(runtimeState.state) && !isRuntimeLoadInFlight(nextState);
  return persistRuntimeState({
    state: nextState,
    supportedLanguagePairs: dedupePairs(
      entries.map((entry) => normalizeSupportedPair({ source: entry.from, target: entry.to })),
    ),
    registryUrl: normalizeRegistryUrl(context?.registryUrl),
    progress: recoveredStaleLoad ? undefined : runtimeState.progress,
    progressLabel: recoveredStaleLoad ? undefined : runtimeState.progressLabel,
  });
}

function resolveRegistryLoadedState(
  runtimeState: StoredWasmNmtRuntimeState,
  hasRegistryEntries: boolean,
  stateUpdatedAt = runtimeState.updatedAt,
): StoredWasmNmtRuntimeState["state"] {
  if (!hasRegistryEntries) {
    return "unsupported";
  }

  if (isRuntimeLoadInFlight(runtimeState.state) && isRuntimeLoadStateFresh(stateUpdatedAt)) {
    return runtimeState.state;
  }

  return (runtimeState.loadedLanguagePairs ?? []).length > 0 ? "ready" : "download-required";
}

function isRuntimeLoadInFlight(state: StoredWasmNmtRuntimeState["state"]): boolean {
  return (
    state === "checking" ||
    state === "downloading" ||
    state === "initializing" ||
    state === "warming-up"
  );
}

function isRuntimeLoadStateFresh(updatedAt: string): boolean {
  const timestamp = Date.parse(updatedAt);
  if (!Number.isFinite(timestamp)) {
    return false;
  }

  const elapsedMs = Date.now() - timestamp;
  return elapsedMs >= 0 && elapsedMs <= RUNTIME_LOAD_STATE_STALE_MS;
}

function resolveModelPair(
  sourceLanguage: string | undefined,
  targetLanguage: string,
): TranslationLanguagePair | null {
  const runtimeState = getRuntimeStateValue();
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

async function preparePairForTranslation(
  pair: TranslationLanguagePair,
  progressLabel: string,
): Promise<void> {
  const cached = isPairCached(pair);
  await persistRuntimeState({
    state: cached ? "initializing" : "downloading",
    activePair: pair,
    progress: cached ? undefined : 0,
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
    state:
      (getRuntimeStateValue().loadedLanguagePairs ?? []).length > 0 ? "ready" : "download-required",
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

    await ensureWorkerTranslationModel(toBergamotPair(pair), context);

    return markPairReady(pair);
  } catch (error: unknown) {
    await persistRuntimeError(error, pair);
    throw error;
  }
}

export async function clearRuntimeCaches(): Promise<StoredWasmNmtRuntimeState> {
  await clearWasmNmtWorkerCaches();
  return persistRuntimeState({
    state: supportsWasmRuntime() ? "download-required" : "unsupported",
    cachedLanguagePairs: [],
    loadedLanguagePairs: [],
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
    if (isPairLoaded(pair)) {
      const [translatedText] = await translateWithWorker([text], pair, context);
      await markPairReady(pair);
      return translatedText ?? text;
    }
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
    if (isPairLoaded(pair)) {
      const translatedTexts = await translateWithWorker(texts, pair, context);
      await markPairReady(pair);
      return translatedTexts;
    }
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
