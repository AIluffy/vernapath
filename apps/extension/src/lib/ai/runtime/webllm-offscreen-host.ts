import { supportsWebGpu } from "~/lib/browser/target";
import {
  createWebLlmEngineAdapter,
  toWebLlmInitProgress,
  type WebLlmEngineAdapter,
  type WebLlmEngineChatCompletion,
  type WebLlmEngineChatCompletionRequest,
} from "~/lib/ai/runtime/webllm-engine";
import type {
  AiGenerateInput,
  AiMessage,
  WebLlmRuntimeLoadSource,
  StoredWebLlmRuntimeState,
} from "~/lib/ai/types";
import { getStoredWebLlmRuntimeState, setStoredWebLlmRuntimeState } from "~/lib/storage/state";

const DEFAULT_WEBLLM_MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";
const WARMUP_PROMPT = "warmup";
const HOST_SESSION_ID = createHostSessionId();

export interface WebLlmHostGenerateResult {
  model: string;
  text: string;
  raw: WebLlmEngineChatCompletion;
  state: StoredWebLlmRuntimeState;
}

let runtimeState = createDefaultRuntimeState(DEFAULT_WEBLLM_MODEL);
let runtimeEngine: WebLlmEngineAdapter | null = null;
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

async function persistRuntimeState(
  patch: Partial<StoredWebLlmRuntimeState> = {},
): Promise<StoredWebLlmRuntimeState> {
  const timestamp = nowIso();
  runtimeState = {
    ...runtimeState,
    ...patch,
    host: "offscreen",
    hostSessionId: HOST_SESSION_ID,
    hostCheckedAt: timestamp,
    updatedAt: timestamp,
  };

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
  if (!runtimeEngine) {
    return runtimeState.diagnostics;
  }

  return runtimeEngine.getDiagnostics();
}

function createRuntimeMessages(input: AiGenerateInput): AiMessage[] {
  return [
    ...(input.system ? [{ role: "system" as const, content: input.system }] : []),
    ...(input.messages ?? []),
    ...(input.prompt ? [{ role: "user" as const, content: input.prompt }] : []),
  ];
}

function createChatCompletionRequest(input: AiGenerateInput): WebLlmEngineChatCompletionRequest {
  const generation = input.generation;
  const wantsJsonObject =
    generation?.responseFormat?.type === "json_object" || Boolean(input.structured);
  const maxTokens =
    generation?.maxTokens ??
    (generation?.kind === "structured-detection"
      ? 320
      : generation?.kind === "translation"
        ? 256
        : 256);
  const temperature =
    generation?.temperature ??
    (wantsJsonObject || generation?.kind === "translation" ? 0 : undefined);
  const request: WebLlmEngineChatCompletionRequest = {
    messages: createRuntimeMessages(input),
    max_tokens: maxTokens,
    temperature,
    top_p: generation?.topP,
    stop: generation?.stop,
  };

  if (wantsJsonObject) {
    request.response_format = {
      type: "json_object",
    };
  }

  return request;
}

function ensureRuntimeEngine(): WebLlmEngineAdapter {
  if (!runtimeEngine) {
    runtimeEngine = createWebLlmEngineAdapter();
  }

  runtimeEngine.setInitProgressCallback((report) => {
    const progress = toWebLlmInitProgress(report);

    void persistRuntimeState({
      state: "initializing",
      transport: "none",
      progress: progress.progress,
      progressLabel: progress.text?.trim() || "Initializing WebLLM model...",
      progressElapsedMs: progress.timeElapsed,
      lastError: undefined,
    });
  });

  return runtimeEngine;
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
    runtimeEngine = null;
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

  const loadedModel = runtimeEngine?.getLoadedModel();
  if (loadedModel === preferredModel) {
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

  runtimeEngine = null;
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
  const engine = runtimeEngine;
  runtimeEngine = null;

  if (engine) {
    await engine.unload().catch(() => undefined);
  }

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

  if (runtimeEngine?.getLoadedModel() === preferredModel && currentState.state === "ready") {
    return currentState;
  }

  if (initializationTask) {
    return initializationTask;
  }

  initializationTask = (async () => {
    const engine = ensureRuntimeEngine();
    const loadedModel = engine.getLoadedModel();
    const shouldReload = Boolean(loadedModel);
    const loadStartedAt = Date.now();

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
      if (shouldReload) {
        await engine.reloadModel(preferredModel);
      } else {
        await engine.loadModel(preferredModel);
      }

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
    !runtimeEngine ||
    runtimeEngine.getLoadedModel() !== preferredModel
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
      await runtimeEngine!.createChatCompletion({
        messages: [{ role: "user", content: WARMUP_PROMPT }],
        max_tokens: 4,
        temperature: 0,
      });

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

  if (runtimeEngine) {
    await runtimeEngine.unload().catch(() => undefined);
    runtimeEngine = null;
  }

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
    !runtimeEngine ||
    runtimeEngine.getLoadedModel() !== preferredModel
  ) {
    throw new Error(state.lastError ?? `WebLLM runtime is not ready for model ${preferredModel}.`);
  }

  const raw = await runtimeEngine.createChatCompletion(createChatCompletionRequest(input));
  const nextState = await persistRuntimeState({
    state: "ready",
    model: preferredModel,
    transport: "official-engine",
    diagnostics: await captureDiagnostics(),
  });

  return {
    model: preferredModel,
    text: raw.choices?.[0]?.message?.content?.trim() ?? "",
    raw,
    state: nextState,
  };
}
