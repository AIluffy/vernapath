import { supportsWebGpu } from "~/lib/browser/target";
import {
  createWebLlmEngineAdapter,
  toWebLlmInitProgress,
  type WebLlmEngineAdapter,
  type WebLlmEngineChatCompletionRequest,
} from "~/lib/ai/runtime/webllm-engine";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiMessage,
  AiProviderState,
  AiTranslateInput,
  AiTranslateResult,
  StoredWebLlmRuntimeState,
} from "~/lib/ai/types";
import { getStoredWebLlmRuntimeState, setStoredWebLlmRuntimeState } from "~/lib/storage/state";

const DEFAULT_WEBLLM_MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";
const WARMUP_PROMPT = "warmup";

let runtimeState = createDefaultRuntimeState(DEFAULT_WEBLLM_MODEL);
let runtimeEngine: WebLlmEngineAdapter | null = null;
let initializationTask: Promise<StoredWebLlmRuntimeState> | null = null;
let warmupTask: Promise<StoredWebLlmRuntimeState> | null = null;

function createDefaultRuntimeState(model: string): StoredWebLlmRuntimeState {
  const supported = supportsWebGpu();

  return {
    state: supported ? "download-required" : "unsupported",
    model,
    supported,
    transport: "none",
    updatedAt: new Date().toISOString(),
  };
}

async function persistRuntimeState(
  patch: Partial<StoredWebLlmRuntimeState> = {},
): Promise<StoredWebLlmRuntimeState> {
  runtimeState = {
    ...runtimeState,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  await setStoredWebLlmRuntimeState(runtimeState);
  return runtimeState;
}

async function syncRuntimeState(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  const storedState = await getStoredWebLlmRuntimeState();
  const supported = supportsWebGpu();

  runtimeState = {
    ...(storedState ?? createDefaultRuntimeState(preferredModel)),
    model: preferredModel,
    supported,
    updatedAt: storedState?.updatedAt ?? new Date().toISOString(),
  };

  if (!supported) {
    runtimeEngine = null;
    return persistRuntimeState({
      state: "unsupported",
      transport: "none",
      progress: undefined,
      progressLabel: undefined,
      progressElapsedMs: undefined,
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
  });
}

function createRuntimeMessages(input: AiGenerateInput): AiMessage[] {
  return [
    ...(input.system ? [{ role: "system" as const, content: input.system }] : []),
    ...(input.messages ?? []),
    ...(input.prompt ? [{ role: "user" as const, content: input.prompt }] : []),
  ];
}

function createChatCompletionRequest(input: AiGenerateInput): WebLlmEngineChatCompletionRequest {
  const request: WebLlmEngineChatCompletionRequest = {
    messages: createRuntimeMessages(input),
    max_tokens: 256,
    temperature: input.structured ? 0 : undefined,
  };

  if (input.structured) {
    request.response_format = {
      type: "json_object",
    };
  }

  return request;
}

function getProgressDetail(progress?: number): string | undefined {
  if (typeof progress !== "number") {
    return undefined;
  }

  return `${Math.round(progress * 100)}%`;
}

function getStateMessage(state: StoredWebLlmRuntimeState = runtimeState): string {
  if (!state.supported) {
    return "Current browser context does not expose the minimum WebGPU runtime needed for WebLLM.";
  }

  if (state.state === "download-required") {
    return `WebLLM can run here, but model ${state.model} is not loaded in the current extension runtime yet.`;
  }

  if (state.state === "initializing") {
    const progress = getProgressDetail(state.progress);
    return [state.progressLabel ?? `Initializing WebLLM model ${state.model}.`, progress]
      .filter(Boolean)
      .join(" ");
  }

  if (state.state === "warming-up") {
    return state.progressLabel ?? `WebLLM is warming up model ${state.model}.`;
  }

  if (state.state === "ready") {
    const gpuVendor = state.diagnostics?.gpuVendor?.trim();
    return gpuVendor
      ? `WebLLM runtime is ready with model ${state.model} on ${gpuVendor} GPU.`
      : `WebLLM runtime is ready with model ${state.model}.`;
  }

  if (state.state === "error") {
    return state.lastError ?? "WebLLM initialization failed.";
  }

  return "WebLLM runtime is waiting to initialize.";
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

async function captureDiagnostics(): Promise<StoredWebLlmRuntimeState["diagnostics"]> {
  if (!runtimeEngine) {
    return runtimeState.diagnostics;
  }

  return runtimeEngine.getDiagnostics();
}

async function resetRuntimeAfterFailure(message: string): Promise<StoredWebLlmRuntimeState> {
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
  });
}

export async function getWebLlmRuntimeState(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  return syncRuntimeState(preferredModel);
}

export async function ensureWebLlmInitialized(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  const currentState = await syncRuntimeState(preferredModel);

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
        diagnostics: await captureDiagnostics(),
      });
    } catch (error: unknown) {
      return resetRuntimeAfterFailure(
        error instanceof Error ? error.message : "Unknown WebLLM error",
      );
    } finally {
      initializationTask = null;
    }
  })();

  return initializationTask;
}

export async function warmupWebLlmRuntime(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  const initializedState = await ensureWebLlmInitialized(preferredModel);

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

export async function generateWithWebLlmRuntime(
  input: AiGenerateInput,
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<AiGenerateResult> {
  const state = await ensureWebLlmInitialized(preferredModel);

  if (
    state.state !== "ready" ||
    !runtimeEngine ||
    runtimeEngine.getLoadedModel() !== preferredModel
  ) {
    throw new Error(getStateMessage(state));
  }

  const response = await runtimeEngine.createChatCompletion(createChatCompletionRequest(input));

  return {
    text: response.choices?.[0]?.message?.content?.trim() ?? "",
    providerId: "webllm",
    model: preferredModel,
    raw: response,
  };
}

export async function translateWithWebLlmRuntime(
  input: AiTranslateInput,
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<AiTranslateResult> {
  const result = await generateWithWebLlmRuntime(
    {
      system: "Translate the provided text and return only the translated result.",
      prompt: [
        `Target language: ${input.targetLang}`,
        input.sourceLang ? `Source language: ${input.sourceLang}` : undefined,
        input.text,
      ]
        .filter(Boolean)
        .join("\n"),
      model: input.model ?? preferredModel,
    },
    input.model ?? preferredModel,
  );

  if (!result.text.trim()) {
    throw new Error("WebLLM returned an empty translation result.");
  }

  return {
    text: result.text,
    providerId: "webllm",
    model: result.model,
  };
}

export async function getWebLlmProviderState(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<AiProviderState> {
  const state = await getWebLlmRuntimeState(preferredModel);

  return {
    id: "webllm",
    status: state.state,
    available: state.state === "ready",
    message: getStateMessage(state),
    modelId: state.model,
    updatedAt: Date.now(),
  };
}
