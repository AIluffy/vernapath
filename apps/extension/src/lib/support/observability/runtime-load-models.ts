import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import { areLocalesEquivalent } from "~/lib/domains/language/normalization/locale-matcher";
import { GEMINI_NANO_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import type { TranslationLanguagePair } from "~/lib/domains/translation-runtime/index.js";
import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";

export interface WebLlmRuntimeLoadModel {
  model: string;
  runtimeModel: string;
  status: StoredWebLlmRuntimeState["state"];
  statusLabel: string;
  detail: string;
  cached: boolean;
  ready: boolean;
  busy: boolean;
  progressPercent: number;
  progressLabel?: string;
  elapsedLabel: string;
  action: "initialize" | "retry" | null;
  actionLabel?: string;
}

export interface WasmNmtRuntimeLoadModel {
  sourceLanguage?: string;
  targetLanguage: string;
  pairLabel: string;
  runtimePairLabel?: string;
  status: StoredWasmNmtRuntimeState["state"];
  statusLabel: string;
  detail: string;
  cached: boolean;
  ready: boolean;
  busy: boolean;
  progressPercent: number;
  progressLabel?: string;
  action: "initialize" | "retry" | null;
  actionLabel?: string;
}

export interface WebLlmRuntimeLoadModelInput {
  selectedProviderId: string | undefined;
  model: string | undefined;
  runtimeState: StoredWebLlmRuntimeState | null | undefined;
  cachedModels: readonly string[];
  fallbackState?: StoredWebLlmRuntimeState["state"];
}

export interface WasmNmtRuntimeLoadModelInput {
  selectedProviderId: string | undefined;
  runtimeState: StoredWasmNmtRuntimeState | null | undefined;
  sourceLanguage?: string;
  targetLanguage: string;
  registryUrl?: string;
  initializeActionLabels?: {
    cached: string;
    missing: string;
  };
}

function createWebLlmRuntimeStateFallback(
  model: string,
  fallbackState: StoredWebLlmRuntimeState["state"],
): StoredWebLlmRuntimeState {
  return {
    state: fallbackState,
    model,
    supported: true,
    host: "none",
    transport: "none",
    updatedAt: new Date().toISOString(),
  };
}

function createWasmNmtRuntimeStateFallback(registryUrl = ""): StoredWasmNmtRuntimeState {
  return {
    state: "download-required",
    supportedLanguagePairs: [],
    cachedLanguagePairs: [],
    registryUrl,
    updatedAt: new Date().toISOString(),
  };
}

function getProgressPercent(progress: number | undefined): number {
  if (typeof progress !== "number" || !Number.isFinite(progress)) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round(progress * 100)));
}

function formatElapsed(milliseconds: number | undefined): string {
  if (!milliseconds || milliseconds < 1000) {
    return "";
  }

  return `${Math.round(milliseconds / 1000)}s elapsed`;
}

function getWebLlmStatusLabel(status: StoredWebLlmRuntimeState["state"], cached: boolean): string {
  if (status === "ready") {
    return "Loaded";
  }

  if (status === "initializing") {
    return "Loading";
  }

  if (status === "warming-up") {
    return "Warming up";
  }

  if (status === "checking") {
    return "Checking";
  }

  if (status === "unsupported") {
    return "Unsupported";
  }

  if (status === "error") {
    return "Load failed";
  }

  return cached ? "Cached" : "Not loaded";
}

function getWebLlmAction(
  status: StoredWebLlmRuntimeState["state"],
  cached: boolean,
  ready: boolean,
  busy: boolean,
): Pick<WebLlmRuntimeLoadModel, "action" | "actionLabel"> {
  if (ready || busy || status === "unsupported") {
    return { action: null };
  }

  if (status === "error") {
    return { action: "retry", actionLabel: "Retry load" };
  }

  return {
    action: "initialize",
    actionLabel: cached ? "Load model" : "Download model",
  };
}

function getWebLlmDetail(input: {
  cached: boolean;
  model: string;
  runtimeModel: string;
  state: StoredWebLlmRuntimeState;
  status: StoredWebLlmRuntimeState["state"];
}): string {
  const currentModelDetail =
    input.runtimeModel && input.runtimeModel !== input.model
      ? ` Current runtime model: ${input.runtimeModel}.`
      : "";

  if (input.status === "ready") {
    return `Model ${input.model} is loaded in the browser runtime.`;
  }

  if (input.status === "initializing" || input.status === "warming-up") {
    return input.state.progressLabel ?? `Loading WebLLM model ${input.model}.`;
  }

  if (input.status === "unsupported") {
    return "This browser context does not expose the WebGPU runtime WebLLM needs.";
  }

  if (input.status === "error") {
    return input.state.lastError ?? `WebLLM could not load model ${input.model}.`;
  }

  if (input.cached) {
    return `Model ${input.model} is cached but not attached to the current runtime.${currentModelDetail}`;
  }

  return `Model ${input.model} needs to be downloaded before WebLLM fallback translation can use it.${currentModelDetail}`;
}

export function createWebLlmRuntimeLoadModel(
  input: WebLlmRuntimeLoadModelInput,
): WebLlmRuntimeLoadModel | null {
  if (input.selectedProviderId !== "webllm") {
    return null;
  }

  const model = input.model?.trim() ?? "";
  if (!model) {
    return null;
  }

  if (model === GEMINI_NANO_WEBLLM_MODEL) {
    const state = input.runtimeState;
    if (
      state?.model === GEMINI_NANO_WEBLLM_MODEL &&
      (state.state === "unsupported" || state.supported === false)
    ) {
      return {
        model,
        runtimeModel: model,
        status: "unsupported",
        statusLabel: "Unsupported",
        detail:
          state.lastError ??
          "Gemini Nano is unavailable in this Chrome context. Enable Chrome built-in AI flags, restart Chrome, then refresh status.",
        cached: true,
        ready: false,
        busy: false,
        progressPercent: 0,
        elapsedLabel: "",
        action: null,
      };
    }

    return {
      model,
      runtimeModel: model,
      status: "ready",
      statusLabel: "Downloaded",
      detail: "Gemini Nano is available as a Chrome embedded browser model.",
      cached: true,
      ready: true,
      busy: false,
      progressPercent: 0,
      elapsedLabel: "",
      action: null,
    };
  }

  const state =
    input.runtimeState ??
    createWebLlmRuntimeStateFallback(model, input.fallbackState ?? "download-required");
  const modelMatchesRuntime = state.model === model;
  const status =
    modelMatchesRuntime || state.state === "unsupported" ? state.state : "download-required";
  const cached = input.cachedModels.includes(model);
  const ready = status === "ready";
  const busy = status === "checking" || status === "initializing" || status === "warming-up";
  const action = getWebLlmAction(status, cached, ready, busy);

  return {
    model,
    runtimeModel: state.model,
    status,
    statusLabel: getWebLlmStatusLabel(status, cached),
    detail: getWebLlmDetail({
      cached,
      model,
      runtimeModel: state.model,
      state,
      status,
    }),
    cached,
    ready,
    busy,
    progressPercent: modelMatchesRuntime ? getProgressPercent(state.progress) : 0,
    progressLabel: modelMatchesRuntime ? state.progressLabel : undefined,
    elapsedLabel: modelMatchesRuntime ? formatElapsed(state.progressElapsedMs) : "",
    ...action,
  };
}

function areLanguagePairsEquivalent(
  left: TranslationLanguagePair | undefined,
  right: TranslationLanguagePair | undefined,
): boolean {
  return Boolean(
    left &&
    right &&
    areLocalesEquivalent(left.source, right.source) &&
    areLocalesEquivalent(left.target, right.target),
  );
}

function resolveRequestedWasmNmtPair(
  state: StoredWasmNmtRuntimeState,
  languagePair: { sourceLanguage?: string; targetLanguage: string },
): TranslationLanguagePair {
  const sourceLanguage = languagePair.sourceLanguage || "auto";
  const supportedPair = state.supportedLanguagePairs.find(
    (pair) =>
      areLocalesEquivalent(pair.target, languagePair.targetLanguage) &&
      (sourceLanguage === "auto" || areLocalesEquivalent(pair.source, sourceLanguage)),
  );

  return (
    supportedPair ?? {
      source: sourceLanguage,
      target: languagePair.targetLanguage,
    }
  );
}

function formatWasmNmtPairLabel(pair: TranslationLanguagePair): string {
  return `${pair.source} -> ${pair.target}`;
}

function getWasmNmtPairError(
  state: StoredWasmNmtRuntimeState,
  requestedPair: TranslationLanguagePair,
): string | undefined {
  for (const [pairKey, error] of Object.entries(state.pairErrors ?? {})) {
    const [source, target] = pairKey.split("->");
    if (
      source &&
      target &&
      areLanguagePairsEquivalent({ source, target }, requestedPair) &&
      error
    ) {
      return error;
    }
  }

  return undefined;
}

function hasKnownWasmNmtLanguagePairs(state: StoredWasmNmtRuntimeState): boolean {
  return state.supportedLanguagePairs.length > 0;
}

function isWasmNmtPairSupported(
  state: StoredWasmNmtRuntimeState,
  requestedPair: TranslationLanguagePair,
): boolean {
  return state.supportedLanguagePairs.some((pair) =>
    areLanguagePairsEquivalent(pair, requestedPair),
  );
}

function getWasmNmtStatusForPair(
  state: StoredWasmNmtRuntimeState,
  requestedPair: TranslationLanguagePair,
  cached: boolean,
): StoredWasmNmtRuntimeState["state"] {
  if (state.state === "unsupported" || state.state === "error") {
    return state.state;
  }

  const loaded = (state.loadedLanguagePairs ?? []).some((pair) =>
    areLanguagePairsEquivalent(pair, requestedPair),
  );
  if (!loaded && getWasmNmtPairError(state, requestedPair)) {
    return "error";
  }

  const busy =
    state.state === "checking" ||
    state.state === "downloading" ||
    state.state === "initializing" ||
    state.state === "warming-up";
  if (busy) {
    return areLanguagePairsEquivalent(state.activePair, requestedPair)
      ? state.state
      : loaded
        ? "ready"
        : "download-required";
  }

  return loaded ? "ready" : "download-required";
}

function getWasmNmtStatusLabel(
  status: StoredWasmNmtRuntimeState["state"],
  cached: boolean,
): string {
  if (status === "ready") {
    return "Loaded";
  }

  if (status === "downloading") {
    return "Downloading";
  }

  if (status === "initializing" || status === "warming-up") {
    return "Loading";
  }

  if (status === "checking") {
    return "Checking";
  }

  if (status === "unsupported") {
    return "Unsupported";
  }

  if (status === "error") {
    return "Load failed";
  }

  return cached ? "Cached" : "Not loaded";
}

function getWasmNmtAction(
  status: StoredWasmNmtRuntimeState["state"],
  cached: boolean,
  ready: boolean,
  busy: boolean,
  initializeActionLabels: NonNullable<WasmNmtRuntimeLoadModelInput["initializeActionLabels"]>,
): Pick<WasmNmtRuntimeLoadModel, "action" | "actionLabel"> {
  if (ready || busy || status === "unsupported") {
    return { action: null };
  }

  if (status === "error") {
    return { action: "retry", actionLabel: "Retry load" };
  }

  return {
    action: "initialize",
    actionLabel: cached ? initializeActionLabels.cached : initializeActionLabels.missing,
  };
}

function getWasmNmtDetail(input: {
  cached: boolean;
  pairLabel: string;
  pairError?: string;
  runtimePairLabel?: string;
  state: StoredWasmNmtRuntimeState;
  status: StoredWasmNmtRuntimeState["state"];
}): string {
  const runtimePairDetail =
    input.runtimePairLabel && input.runtimePairLabel !== input.pairLabel
      ? ` Current runtime pair: ${input.runtimePairLabel}.`
      : "";

  if (input.status === "ready") {
    return `Language pair ${input.pairLabel} is loaded for offline translation.`;
  }

  if (
    input.status === "checking" ||
    input.status === "downloading" ||
    input.status === "initializing" ||
    input.status === "warming-up"
  ) {
    return input.state.progressLabel ?? `Loading WASM NMT language pair ${input.pairLabel}.`;
  }

  if (input.status === "unsupported") {
    return "This browser context does not expose the WebAssembly runtime WASM NMT needs.";
  }

  if (input.status === "error") {
    return (
      input.pairError ?? input.state.lastError ?? `WASM NMT could not load ${input.pairLabel}.`
    );
  }

  if (input.cached) {
    return `Language pair ${input.pairLabel} is cached and can be attached to the runtime.${runtimePairDetail}`;
  }

  return `Language pair ${input.pairLabel} needs to be downloaded before WASM NMT fallback translation can use it.${runtimePairDetail}`;
}

export function createWasmNmtRuntimeLoadModel(
  input: WasmNmtRuntimeLoadModelInput,
): WasmNmtRuntimeLoadModel | null {
  if (input.selectedProviderId !== "wasm-nmt") {
    return null;
  }

  const state = input.runtimeState ?? createWasmNmtRuntimeStateFallback(input.registryUrl);
  const requestedPair = resolveRequestedWasmNmtPair(state, input);
  const pairLabel = formatWasmNmtPairLabel(requestedPair);
  const runtimePairLabel = state.activePair ? formatWasmNmtPairLabel(state.activePair) : undefined;
  if (
    requestedPair.source !== "auto" &&
    areLocalesEquivalent(requestedPair.source, requestedPair.target)
  ) {
    return {
      sourceLanguage: requestedPair.source,
      targetLanguage: requestedPair.target,
      pairLabel,
      runtimePairLabel,
      status: "ready",
      statusLabel: "No model needed",
      detail: `WASM NMT does not need to download a model because source and target languages already match for ${pairLabel}.`,
      cached: false,
      ready: true,
      busy: false,
      progressPercent: 0,
      action: null,
    };
  }

  if (
    state.state !== "unsupported" &&
    hasKnownWasmNmtLanguagePairs(state) &&
    !isWasmNmtPairSupported(state, requestedPair)
  ) {
    return {
      sourceLanguage: requestedPair.source === "auto" ? undefined : requestedPair.source,
      targetLanguage: requestedPair.target,
      pairLabel,
      runtimePairLabel,
      status: "unsupported",
      statusLabel: "Unsupported pair",
      detail: `WASM NMT does not support ${pairLabel}. Choose a supported language pair before downloading.`,
      cached: false,
      ready: false,
      busy: false,
      progressPercent: 0,
      action: null,
    };
  }

  const cached = state.cachedLanguagePairs.some((pair) =>
    areLanguagePairsEquivalent(pair, requestedPair),
  );
  const status = getWasmNmtStatusForPair(state, requestedPair, cached);
  const ready = status === "ready";
  const busy =
    status === "checking" ||
    status === "downloading" ||
    status === "initializing" ||
    status === "warming-up";
  const pairError = getWasmNmtPairError(state, requestedPair);
  const action = getWasmNmtAction(
    status,
    cached,
    ready,
    busy,
    input.initializeActionLabels ?? {
      cached: "Load language pair",
      missing: "Download language pair",
    },
  );
  const activePairMatches = areLanguagePairsEquivalent(state.activePair, requestedPair);

  return {
    sourceLanguage: requestedPair.source === "auto" ? undefined : requestedPair.source,
    targetLanguage: requestedPair.target,
    pairLabel,
    runtimePairLabel,
    status,
    statusLabel: getWasmNmtStatusLabel(status, cached),
    detail: getWasmNmtDetail({
      cached,
      pairLabel,
      pairError,
      runtimePairLabel,
      state,
      status,
    }),
    cached,
    ready,
    busy,
    progressPercent: activePairMatches ? getProgressPercent(state.progress) : 0,
    progressLabel: activePairMatches ? state.progressLabel : undefined,
    ...action,
  };
}
