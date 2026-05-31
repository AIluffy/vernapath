import { supportsWebGpu } from "~/lib/platform/browser/target";
import {
  captureBrowserAiWebLlmDiagnostics,
  createBrowserAiWebLlmModel,
  generateBrowserAiWebLlmText,
  initializeBrowserAiWebLlmModel,
  isBrowserAiWebLlmModelReady,
  unloadBrowserAiWebLlmModel,
  type BrowserAiWebLlmModel,
  type WebLLMProgress,
} from "~/lib/domains/ai/runtime/browser-ai-webllm";
import type {
  AiGenerateInput,
  WebLlmRuntimeLoadSource,
  StoredWebLlmRuntimeState,
} from "~/lib/domains/ai/types";
import { DEFAULT_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import {
  addWebLlmCachedModel,
  getStoredWebLlmRuntimeState,
  removeWebLlmCachedModel,
  setStoredWebLlmRuntimeState,
} from "~/lib/platform/storage/state";
import { reportSuppressedError } from "~/lib/support/shared/errors";
const WARMUP_PROMPT = "warmup";
const HOST_SESSION_ID = createHostSessionId();

export interface WebLlmHostGenerateResult {
  model: string;
  text: string;
  raw: unknown;
  state: StoredWebLlmRuntimeState;
}

let runtimeState = createDefaultRuntimeState(DEFAULT_WEBLLM_MODEL);
let runtimeModel: BrowserAiWebLlmModel | null = null;
let initializationTask: Promise<StoredWebLlmRuntimeState> | null = null;
let warmupTask: Promise<StoredWebLlmRuntimeState> | null = null;

function createHostSessionId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `offscreen-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  );
}

function nowIso(): string {
  return new Date().toISOString();
}

function createDefaultRuntimeState(model: string): StoredWebLlmRuntimeState {
  const supported = supportsWebGpu();

  return {
    state: supported ? "download-required" : "unsupported",
    model,
    supported,
    host: "offscreen",
    hostSessionId: HOST_SESSION_ID,
    hostCheckedAt: nowIso(),
    transport: "none",
    updatedAt: nowIso(),
  };
}

function omitStatusCheckTimestamps(
  state: StoredWebLlmRuntimeState,
): Omit<StoredWebLlmRuntimeState, "hostCheckedAt" | "updatedAt"> {
  const { hostCheckedAt: _hostCheckedAt, updatedAt: _updatedAt, ...stableState } = state;
  return stableState;
}

function hasMaterialRuntimeStateChange(
  currentState: StoredWebLlmRuntimeState,
  nextState: StoredWebLlmRuntimeState,
): boolean {
  return (
    JSON.stringify(omitStatusCheckTimestamps(currentState)) !==
    JSON.stringify(omitStatusCheckTimestamps(nextState))
  );
}

async function persistRuntimeState(
  patch: Partial<StoredWebLlmRuntimeState> = {},
): Promise<StoredWebLlmRuntimeState> {
  const timestamp = nowIso();
  const nextRuntimeState: StoredWebLlmRuntimeState = {
    ...runtimeState,
    ...patch,
    host: "offscreen",
    hostSessionId: HOST_SESSION_ID,
    hostCheckedAt: timestamp,
    updatedAt: timestamp,
  };

  if (!hasMaterialRuntimeStateChange(runtimeState, nextRuntimeState)) {
    return runtimeState;
  }

  runtimeState = nextRuntimeState;
  await setStoredWebLlmRuntimeState(runtimeState);
  return runtimeState;
}

function getRecoveredLoadSource(
  storedState: StoredWebLlmRuntimeState | null,
  preferredModel: string,
): WebLlmRuntimeLoadSource | undefined {
  if (!storedState?.initializedAt || storedState.model !== preferredModel) {
    return undefined;
  }

  if (storedState.hostSessionId && storedState.hostSessionId !== HOST_SESSION_ID) {
    return "host-rebuild";
  }

  return storedState.loadSource ?? "cache-reused";
}

async function captureDiagnostics(): Promise<StoredWebLlmRuntimeState["diagnostics"]> {
  return (await captureBrowserAiWebLlmDiagnostics(runtimeModel)) ?? runtimeState.diagnostics;
}

function applyInitProgress(progress: WebLLMProgress): void {
  void persistRuntimeState({
    state: "initializing",
    transport: "none",
    progress: progress.progress,
    progressLabel: progress.text?.trim() || "Initializing WebLLM model...",
    progressElapsedMs: progress.timeElapsed,
    lastError: undefined,
  });
}

function ensureRuntimeModel(modelId: string): BrowserAiWebLlmModel {
  if (!runtimeModel || runtimeModel.modelId !== modelId) {
    runtimeModel = createBrowserAiWebLlmModel(modelId, {
      initProgressCallback: applyInitProgress,
    });
  }

  return runtimeModel;
}

async function syncRuntimeState(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  const storedState = await getStoredWebLlmRuntimeState();
  const supported = supportsWebGpu();
  const recoveredLoadSource = getRecoveredLoadSource(storedState, preferredModel);

  runtimeState = {
    ...(storedState ?? createDefaultRuntimeState(preferredModel)),
    model: preferredModel,
    supported,
    updatedAt: storedState?.updatedAt ?? nowIso(),
  };

  if (!supported) {
    runtimeModel = null;
    return persistRuntimeState({
      state: "unsupported",
      transport: "none",
      progress: undefined,
      progressLabel: undefined,
      progressElapsedMs: undefined,
      loadSource: recoveredLoadSource,
    });
  }

  if (initializationTask || warmupTask) {
    return persistRuntimeState({
      model: preferredModel,
      supported,
    });
  }

  if (runtimeModel?.modelId === preferredModel && isBrowserAiWebLlmModelReady(runtimeModel)) {
    return persistRuntimeState({
      state: runtimeState.state === "error" ? "error" : "ready",
      transport: "official-engine",
      model: preferredModel,
      supported,
      loadSource: recoveredLoadSource ?? runtimeState.loadSource,
    });
  }

  if (runtimeState.state === "error") {
    return persistRuntimeState({
      model: preferredModel,
      supported,
      transport: "none",
      progress: undefined,
      progressLabel: undefined,
      progressElapsedMs: undefined,
      loadSource: recoveredLoadSource ?? runtimeState.loadSource,
    });
  }

  runtimeModel = null;
  return persistRuntimeState({
    state: "download-required",
    model: preferredModel,
    supported,
    transport: "none",
    progress: undefined,
    progressLabel: undefined,
    progressElapsedMs: undefined,
    loadSource: recoveredLoadSource ?? runtimeState.loadSource,
  });
}

async function resetRuntimeAfterFailure(
  message: string,
  patch: Partial<StoredWebLlmRuntimeState> = {},
): Promise<StoredWebLlmRuntimeState> {
  const model = runtimeModel;
  runtimeModel = null;
  await unloadBrowserAiWebLlmModel(model);

  return persistRuntimeState({
    state: "error",
    transport: "none",
    lastError: message,
    progress: undefined,
    progressLabel: undefined,
    progressElapsedMs: undefined,
    ...patch,
  });
}

export async function getWebLlmHostState(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  return syncRuntimeState(preferredModel);
}

export async function initializeWebLlmHost(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  const previousState = await getStoredWebLlmRuntimeState();
  const currentState = await syncRuntimeState(preferredModel);
  const nextLoadSource =
    !previousState?.initializedAt || previousState.model !== preferredModel
      ? "cold-start"
      : previousState.hostSessionId && previousState.hostSessionId !== HOST_SESSION_ID
        ? "host-rebuild"
        : "cache-reused";

  if (!currentState.supported) {
    return currentState;
  }

  if (
    runtimeModel?.modelId === preferredModel &&
    isBrowserAiWebLlmModelReady(runtimeModel) &&
    currentState.state === "ready"
  ) {
    return currentState;
  }

  if (initializationTask) {
    return initializationTask;
  }

  initializationTask = (async () => {
    const loadStartedAt = Date.now();

    if (runtimeModel && runtimeModel.modelId !== preferredModel) {
      await unloadBrowserAiWebLlmModel(runtimeModel);
      runtimeModel = null;
    }

    const model = ensureRuntimeModel(preferredModel);

    await persistRuntimeState({
      state: "initializing",
      model: preferredModel,
      supported: true,
      transport: "none",
      lastError: undefined,
      progress: 0,
      progressLabel: "Loading WebLLM model...",
      progressElapsedMs: 0,
      warmedUpAt: undefined,
      loadSource: nextLoadSource,
      lastLoadDurationMs: undefined,
    });

    try {
      await initializeBrowserAiWebLlmModel(model);
      await addWebLlmCachedModel(preferredModel);

      return await persistRuntimeState({
        state: "ready",
        model: preferredModel,
        transport: "official-engine",
        initializedAt: new Date().toISOString(),
        warmedUpAt: undefined,
        lastError: undefined,
        progress: undefined,
        progressLabel: undefined,
        progressElapsedMs: undefined,
        loadSource: nextLoadSource,
        lastLoadDurationMs: Date.now() - loadStartedAt,
        diagnostics: await captureDiagnostics(),
      });
    } catch (error: unknown) {
      await removeWebLlmCachedModel(preferredModel).catch((cleanupError: unknown) => {
        reportSuppressedError(
          "webllm-offscreen-host",
          "Failed to remove cached WebLLM model after initialization failure.",
          cleanupError,
          { model: preferredModel },
        );
      });
      return resetRuntimeAfterFailure(
        error instanceof Error ? error.message : "Unknown WebLLM error",
        {
          loadSource: nextLoadSource,
          lastLoadDurationMs: Date.now() - loadStartedAt,
        },
      );
    } finally {
      initializationTask = null;
    }
  })();

  return initializationTask;
}

export async function warmupWebLlmHost(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  const initializedState = await initializeWebLlmHost(preferredModel);

  if (
    initializedState.state !== "ready" ||
    !runtimeModel ||
    runtimeModel.modelId !== preferredModel ||
    !isBrowserAiWebLlmModelReady(runtimeModel)
  ) {
    return initializedState;
  }

  if (warmupTask) {
    return warmupTask;
  }

  warmupTask = (async () => {
    await persistRuntimeState({
      state: "warming-up",
      progress: undefined,
      progressLabel: `Warming up WebLLM model ${preferredModel}.`,
      progressElapsedMs: undefined,
      lastError: undefined,
    });

    try {
      await generateBrowserAiWebLlmText(
        {
          prompt: WARMUP_PROMPT,
          generation: {
            kind: "general",
            maxTokens: 4,
            temperature: 0,
          },
        },
        runtimeModel!,
      );

      return await persistRuntimeState({
        state: "ready",
        transport: "official-engine",
        warmedUpAt: new Date().toISOString(),
        progress: undefined,
        progressLabel: undefined,
        progressElapsedMs: undefined,
        diagnostics: await captureDiagnostics(),
      });
    } catch (error: unknown) {
      return resetRuntimeAfterFailure(
        error instanceof Error ? error.message : "WebLLM warmup failed",
      );
    } finally {
      warmupTask = null;
    }
  })();

  return warmupTask;
}

export async function retryWebLlmHost(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  await unloadWebLlmHost(preferredModel);
  return initializeWebLlmHost(preferredModel);
}

export async function unloadWebLlmHost(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  initializationTask = null;
  warmupTask = null;

  await unloadBrowserAiWebLlmModel(runtimeModel);
  runtimeModel = null;

  // TODO: The offscreen document is shared with WASM-NMT and potentially other
  // runtimes. Do not close it here without reference counting. A shared idle
  // timer or reference-counted close policy should be implemented separately.

  const supported = supportsWebGpu();
  return persistRuntimeState({
    state: supported ? "download-required" : "unsupported",
    model: preferredModel,
    supported,
    transport: "none",
    progress: undefined,
    progressLabel: undefined,
    progressElapsedMs: undefined,
    warmedUpAt: undefined,
  });
}

export async function generateWithWebLlmHost(
  input: AiGenerateInput,
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<WebLlmHostGenerateResult> {
  const state = await initializeWebLlmHost(preferredModel);

  if (
    state.state !== "ready" ||
    !runtimeModel ||
    runtimeModel.modelId !== preferredModel ||
    !isBrowserAiWebLlmModelReady(runtimeModel)
  ) {
    throw new Error(state.lastError ?? `WebLLM runtime is not ready for model ${preferredModel}.`);
  }

  const generated = await generateBrowserAiWebLlmText(input, runtimeModel);
  const nextState = await persistRuntimeState({
    state: "ready",
    model: preferredModel,
    transport: "official-engine",
    diagnostics: await captureDiagnostics(),
  });

  return {
    model: generated.model,
    text: generated.text,
    raw: generated.raw,
    state: nextState,
  };
}
