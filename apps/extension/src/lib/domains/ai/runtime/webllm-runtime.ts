import { supportsWebGpu } from "~/lib/platform/browser/target";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProviderState,
  AiTranslateInput,
  AiTranslateResult,
  StoredWebLlmRuntimeState,
  WebLlmRuntimeStatus,
} from "~/lib/domains/ai/types";
import {
  DEFAULT_WEBLLM_MODEL,
  DEFAULT_WEBLLM_TRANSLATION_PROMPT,
} from "~/lib/domains/translation/provider-definitions";
import { requestOffscreenTask } from "~/lib/platform/messaging/rpc";
import {
  getStoredWebLlmRuntimeState,
  setStoredWebLlmRuntimeState,
} from "~/lib/platform/storage/state";

let runtimeState = createDefaultRuntimeState(DEFAULT_WEBLLM_MODEL);
let initializationTask: Promise<StoredWebLlmRuntimeState> | null = null;
let warmupTask: Promise<StoredWebLlmRuntimeState> | null = null;

function createDefaultRuntimeState(model: string): StoredWebLlmRuntimeState {
  const supported = supportsWebGpu();

  return {
    state: supported ? "download-required" : "unsupported",
    model,
    supported,
    host: "none",
    transport: "none",
    updatedAt: new Date().toISOString(),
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
  const nextRuntimeState: StoredWebLlmRuntimeState = {
    ...runtimeState,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  if (!hasMaterialRuntimeStateChange(runtimeState, nextRuntimeState)) {
    return runtimeState;
  }

  runtimeState = nextRuntimeState;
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

  try {
    const hostState = await requestWebLlmStateFromHost(preferredModel);
    return persistRuntimeState({
      ...hostState,
      model: preferredModel,
      supported,
    });
  } catch (error: unknown) {
    return persistRuntimeState({
      state: "download-required",
      model: preferredModel,
      supported,
      transport: "none",
      progress: undefined,
      progressLabel: undefined,
      progressElapsedMs: undefined,
      lastError: error instanceof Error ? error.message : "Failed to query WebLLM offscreen host.",
    });
  }
}

function getProgressDetail(progress?: number): string | undefined {
  if (typeof progress !== "number") {
    return undefined;
  }

  return `${Math.round(progress * 100)}%`;
}

function createUnavailableState(
  preferredModel: string,
  nextState: WebLlmRuntimeStatus,
  message: string,
): StoredWebLlmRuntimeState {
  return {
    ...runtimeState,
    state: nextState,
    model: preferredModel,
    supported: supportsWebGpu(),
    transport: "none",
    lastError: nextState === "error" ? message : undefined,
    progress: undefined,
    progressLabel: undefined,
    progressElapsedMs: undefined,
    updatedAt: new Date().toISOString(),
  };
}

export function getWebLlmRuntimeMessage(state: StoredWebLlmRuntimeState = runtimeState): string {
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

function isStateTaskResult(
  result: Awaited<ReturnType<typeof requestOffscreenTask>>,
  expectedTask:
    | "webllm.get-state"
    | "webllm.initialize"
    | "webllm.warmup"
    | "webllm.retry"
    | "webllm.unload",
): result is Extract<
  Awaited<ReturnType<typeof requestOffscreenTask>>,
  {
    task:
      | "webllm.get-state"
      | "webllm.initialize"
      | "webllm.warmup"
      | "webllm.retry"
      | "webllm.unload";
  }
> {
  return result.task === expectedTask;
}

function isGenerateTaskResult(
  result: Awaited<ReturnType<typeof requestOffscreenTask>>,
): result is Extract<
  Awaited<ReturnType<typeof requestOffscreenTask>>,
  { task: "webllm.generate" }
> {
  return result.task === "webllm.generate";
}

async function requestWebLlmStateFromHost(
  preferredModel: string,
): Promise<StoredWebLlmRuntimeState> {
  const result = await requestOffscreenTask({
    task: "webllm.get-state",
    model: preferredModel,
  });

  if (!isStateTaskResult(result, "webllm.get-state")) {
    throw new Error("Unexpected WebLLM offscreen state response.");
  }

  return result.state;
}

async function requestLifecycleTask(
  task: "webllm.initialize" | "webllm.warmup" | "webllm.retry" | "webllm.unload",
  preferredModel: string,
): Promise<StoredWebLlmRuntimeState> {
  const result = await requestOffscreenTask(
    task === "webllm.unload"
      ? {
          task,
          model: preferredModel,
        }
      : {
          task,
          model: preferredModel,
        },
  );

  if (!isStateTaskResult(result, task)) {
    throw new Error(`Unexpected WebLLM offscreen response for ${task}.`);
  }

  return result.state;
}

export async function getWebLlmRuntimeState(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  const currentState = await syncRuntimeState(preferredModel);

  if (!currentState.supported) {
    return currentState;
  }

  try {
    return await persistRuntimeState(await requestWebLlmStateFromHost(preferredModel));
  } catch (error: unknown) {
    return persistRuntimeState(
      createUnavailableState(
        preferredModel,
        currentState.state === "error" ? "error" : "download-required",
        error instanceof Error ? error.message : "Failed to query WebLLM offscreen host.",
      ),
    );
  }
}

export async function ensureWebLlmInitialized(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  const currentState = await getWebLlmRuntimeState(preferredModel);

  if (!currentState.supported) {
    return currentState;
  }

  if (currentState.state === "ready") {
    return currentState;
  }

  if (initializationTask) {
    return initializationTask;
  }

  initializationTask = (async () => {
    try {
      return await persistRuntimeState(
        await requestLifecycleTask("webllm.initialize", preferredModel),
      );
    } catch (error: unknown) {
      return persistRuntimeState(
        createUnavailableState(
          preferredModel,
          "error",
          error instanceof Error ? error.message : "Unknown WebLLM error",
        ),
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
  const initializedState = await getWebLlmRuntimeState(preferredModel);

  if (initializedState.state !== "ready") {
    return initializedState;
  }

  if (warmupTask) {
    return warmupTask;
  }

  warmupTask = (async () => {
    try {
      return await persistRuntimeState(await requestLifecycleTask("webllm.warmup", preferredModel));
    } catch (error: unknown) {
      return persistRuntimeState(
        createUnavailableState(
          preferredModel,
          "error",
          error instanceof Error ? error.message : "WebLLM warmup failed",
        ),
      );
    } finally {
      warmupTask = null;
    }
  })();

  return warmupTask;
}

export async function retryWebLlmRuntime(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  return persistRuntimeState(await requestLifecycleTask("webllm.retry", preferredModel));
}

export async function unloadWebLlmRuntime(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  return persistRuntimeState(await requestLifecycleTask("webllm.unload", preferredModel));
}

export async function generateWithWebLlmRuntime(
  input: AiGenerateInput,
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<AiGenerateResult> {
  const result = await requestOffscreenTask({
    task: "webllm.generate",
    model: preferredModel,
    input,
  });

  if (!isGenerateTaskResult(result)) {
    throw new Error("Unexpected WebLLM offscreen generate response.");
  }

  await persistRuntimeState(result.state);

  return {
    ...result.result,
    providerId: "webllm",
  };
}

export async function translateWithWebLlmRuntime(
  input: AiTranslateInput,
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<AiTranslateResult> {
  const result = await generateWithWebLlmRuntime(
    {
      system: input.prompt ?? DEFAULT_WEBLLM_TRANSLATION_PROMPT,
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
    message: getWebLlmRuntimeMessage(state),
    modelId: state.model,
    updatedAt: Date.now(),
  };
}
