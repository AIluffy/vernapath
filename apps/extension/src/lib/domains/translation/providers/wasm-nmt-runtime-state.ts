import type { TranslationLanguagePair } from "~/lib/domains/translation-runtime/index.js";
import { areLocalesEquivalent } from "~/lib/domains/language/normalization/locale-matcher";
import {
  getStoredWasmNmtRuntimeState,
  setStoredWasmNmtRuntimeState,
} from "~/lib/platform/storage/state";
import {
  DEFAULT_WASM_NMT_REGISTRY_URL,
  dedupePairs,
  normalizeRegistryUrl,
} from "./wasm-nmt-registry";
import type { StoredWasmNmtRuntimeState } from "./wasm-nmt-types";

let runtimeState: StoredWasmNmtRuntimeState = createDefaultRuntimeState(
  DEFAULT_WASM_NMT_REGISTRY_URL,
);

function createDefaultRuntimeState(registryUrl: string): StoredWasmNmtRuntimeState {
  return {
    state: supportsWasmRuntime() ? "download-required" : "unsupported",
    supportedLanguagePairs: [],
    cachedLanguagePairs: [],
    loadedLanguagePairs: [],
    pairErrors: {},
    registryUrl,
    updatedAt: new Date().toISOString(),
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function omitUpdatedAt(
  state: StoredWasmNmtRuntimeState,
): Omit<StoredWasmNmtRuntimeState, "updatedAt"> {
  const { updatedAt: _updatedAt, ...stableState } = state;
  return stableState;
}

function hasMaterialRuntimeStateChange(
  currentState: StoredWasmNmtRuntimeState,
  nextState: StoredWasmNmtRuntimeState,
): boolean {
  return JSON.stringify(omitUpdatedAt(currentState)) !== JSON.stringify(omitUpdatedAt(nextState));
}

export function getRuntimeStateValue(): StoredWasmNmtRuntimeState {
  return runtimeState;
}

export function supportsWasmRuntime(): boolean {
  return (
    typeof WebAssembly !== "undefined" &&
    typeof TextEncoder !== "undefined" &&
    typeof TextDecoder !== "undefined" &&
    typeof URL !== "undefined"
  );
}

export function isPairCached(pair: TranslationLanguagePair): boolean {
  return runtimeState.cachedLanguagePairs.some(
    (candidate) =>
      areLocalesEquivalent(candidate.source, pair.source) &&
      areLocalesEquivalent(candidate.target, pair.target),
  );
}

export function isPairLoaded(pair: TranslationLanguagePair): boolean {
  return (runtimeState.loadedLanguagePairs ?? []).some(
    (candidate) =>
      areLocalesEquivalent(candidate.source, pair.source) &&
      areLocalesEquivalent(candidate.target, pair.target),
  );
}

function getPairStateKey(pair: TranslationLanguagePair): string {
  return `${pair.source}->${pair.target}`;
}

export async function persistRuntimeState(
  patch: Partial<StoredWasmNmtRuntimeState> = {},
): Promise<StoredWasmNmtRuntimeState> {
  const nextRuntimeState = {
    ...runtimeState,
    ...patch,
  };

  if (!hasMaterialRuntimeStateChange(runtimeState, nextRuntimeState)) {
    return runtimeState;
  }

  runtimeState = {
    ...nextRuntimeState,
    updatedAt: new Date().toISOString(),
  };

  await setStoredWasmNmtRuntimeState(runtimeState);
  return runtimeState;
}

export async function loadStoredRuntimeState(
  registryUrl = DEFAULT_WASM_NMT_REGISTRY_URL,
): Promise<void> {
  const normalizedRegistryUrl = normalizeRegistryUrl(registryUrl);
  const storedState = await getStoredWasmNmtRuntimeState();
  if (!storedState) {
    runtimeState = createDefaultRuntimeState(normalizedRegistryUrl);
    return;
  }

  const storedRegistryUrl = normalizeRegistryUrl(storedState.registryUrl || normalizedRegistryUrl);
  if (storedRegistryUrl !== normalizedRegistryUrl) {
    runtimeState = createDefaultRuntimeState(normalizedRegistryUrl);
    return;
  }

  runtimeState = {
    ...storedState,
    state: supportsWasmRuntime() ? storedState.state : "unsupported",
    registryUrl: storedRegistryUrl,
    supportedLanguagePairs: dedupePairs(storedState.supportedLanguagePairs ?? []),
    cachedLanguagePairs: dedupePairs(storedState.cachedLanguagePairs ?? []),
    loadedLanguagePairs: dedupePairs(storedState.loadedLanguagePairs ?? []),
    pairErrors: storedState.pairErrors ?? {},
    updatedAt: storedState.updatedAt ?? new Date().toISOString(),
  };
}

export async function persistRuntimeError(
  error: unknown,
  activePair?: TranslationLanguagePair,
): Promise<StoredWasmNmtRuntimeState> {
  const pairErrors = { ...runtimeState.pairErrors };
  if (activePair) {
    pairErrors[getPairStateKey(activePair)] = getErrorMessage(error);
  }

  return persistRuntimeState({
    state: (runtimeState.loadedLanguagePairs ?? []).length > 0 ? "ready" : "error",
    activePair,
    lastError: getErrorMessage(error),
    pairErrors,
    progress: undefined,
    progressLabel: undefined,
  });
}

export async function markPairReady(
  pair: TranslationLanguagePair,
): Promise<StoredWasmNmtRuntimeState> {
  const pairErrors = { ...runtimeState.pairErrors };
  delete pairErrors[getPairStateKey(pair)];

  return persistRuntimeState({
    state: "ready",
    initializedAt: runtimeState.initializedAt ?? new Date().toISOString(),
    cachedLanguagePairs: dedupePairs([...runtimeState.cachedLanguagePairs, pair]),
    loadedLanguagePairs: dedupePairs([...(runtimeState.loadedLanguagePairs ?? []), pair]),
    activePair: pair,
    progress: undefined,
    progressLabel: undefined,
    lastError: undefined,
    pairErrors,
  });
}
