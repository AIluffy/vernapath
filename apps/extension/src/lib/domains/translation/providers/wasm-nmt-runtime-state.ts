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
    registryUrl,
    updatedAt: new Date().toISOString(),
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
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

export async function persistRuntimeState(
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

export async function loadStoredRuntimeState(
  registryUrl = DEFAULT_WASM_NMT_REGISTRY_URL,
): Promise<void> {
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

export async function persistRuntimeError(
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

export async function markPairReady(
  pair: TranslationLanguagePair,
): Promise<StoredWasmNmtRuntimeState> {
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
