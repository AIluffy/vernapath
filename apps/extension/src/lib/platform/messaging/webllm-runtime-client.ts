import type {
  AiGenerateInput,
  AiGenerateResult,
  StoredWebLlmRuntimeState,
} from "~/lib/domains/ai/types";
import type { OffscreenTaskPayload, OffscreenTaskResult } from "~/lib/platform/messaging/protocol";
import { requestOffscreenTask } from "~/lib/platform/messaging/rpc";

type WebLlmStateTask = "webllm.get-state";
type WebLlmLifecycleTask = "webllm.initialize" | "webllm.warmup" | "webllm.retry" | "webllm.unload";
type WebLlmStateResult = Extract<
  OffscreenTaskResult,
  {
    task: WebLlmStateTask | WebLlmLifecycleTask;
  }
>;
type WebLlmGenerateResult = Extract<OffscreenTaskResult, { task: "webllm.generate" }>;

export interface WebLlmHostGenerateRuntimeResult {
  state: StoredWebLlmRuntimeState;
  result: AiGenerateResult;
}

function isWebLlmStateTaskResult(
  result: OffscreenTaskResult,
  expectedTask: WebLlmStateTask | WebLlmLifecycleTask,
): result is WebLlmStateResult {
  return result.task === expectedTask;
}

function isWebLlmGenerateTaskResult(result: OffscreenTaskResult): result is WebLlmGenerateResult {
  return result.task === "webllm.generate";
}

export async function getWebLlmHostState(model?: string): Promise<StoredWebLlmRuntimeState> {
  const result = await requestOffscreenTask({
    task: "webllm.get-state",
    model,
  });

  if (!isWebLlmStateTaskResult(result, "webllm.get-state")) {
    throw new Error("Unexpected WebLLM offscreen state response.");
  }

  return result.state;
}

export async function runWebLlmHostLifecycleTask(
  task: WebLlmLifecycleTask,
  model?: string,
): Promise<StoredWebLlmRuntimeState> {
  let payload: Extract<OffscreenTaskPayload, { task: WebLlmLifecycleTask }>;

  if (task === "webllm.unload") {
    payload = {
      task,
      model,
    };
  } else {
    if (model === undefined) {
      throw new Error(`WebLLM lifecycle task ${task} requires a model.`);
    }
    payload = {
      task,
      model,
    };
  }

  const result = await requestOffscreenTask(payload);

  if (!isWebLlmStateTaskResult(result, task)) {
    throw new Error(`Unexpected WebLLM offscreen response for ${task}.`);
  }

  return result.state;
}

export function initializeWebLlmHostRuntime(model: string): Promise<StoredWebLlmRuntimeState> {
  return runWebLlmHostLifecycleTask("webllm.initialize", model);
}

export function warmupWebLlmHostRuntime(model: string): Promise<StoredWebLlmRuntimeState> {
  return runWebLlmHostLifecycleTask("webllm.warmup", model);
}

export function retryWebLlmHostRuntime(model: string): Promise<StoredWebLlmRuntimeState> {
  return runWebLlmHostLifecycleTask("webllm.retry", model);
}

export function unloadWebLlmHostRuntime(model?: string): Promise<StoredWebLlmRuntimeState> {
  return runWebLlmHostLifecycleTask("webllm.unload", model);
}

export async function generateWithWebLlmHostRuntime(
  input: AiGenerateInput,
  model: string,
): Promise<WebLlmHostGenerateRuntimeResult> {
  const result = await requestOffscreenTask({
    task: "webllm.generate",
    model,
    input,
  });

  if (!isWebLlmGenerateTaskResult(result)) {
    throw new Error("Unexpected WebLLM offscreen generate response.");
  }

  return {
    state: result.state,
    result: result.result,
  };
}
