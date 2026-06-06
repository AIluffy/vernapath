import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";

const mocks = vi.hoisted(() => ({
  requestOffscreenTask: vi.fn(),
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  requestOffscreenTask: mocks.requestOffscreenTask,
}));

import {
  generateWithWebLlmHostRuntime,
  getWebLlmHostState,
  initializeWebLlmHostRuntime,
  retryWebLlmHostRuntime,
  runWebLlmHostLifecycleTask,
  unloadWebLlmHostRuntime,
  warmupWebLlmHostRuntime,
} from "../webllm-runtime-client";

const runtimeState = {
  state: "ready",
  model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  supported: true,
  host: "offscreen",
  hostSessionId: "offscreen-test",
  hostCheckedAt: "2026-05-31T00:00:00.000Z",
  transport: "official-engine",
  updatedAt: "2026-05-31T00:00:00.000Z",
} satisfies StoredWebLlmRuntimeState;

describe("WebLLM runtime client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requestOffscreenTask.mockResolvedValue({
      task: "webllm.get-state",
      state: runtimeState,
    });
  });

  it("wraps WebLLM state requests with the existing offscreen task payload", async () => {
    await expect(getWebLlmHostState(runtimeState.model)).resolves.toEqual(runtimeState);

    expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
      task: "webllm.get-state",
      model: runtimeState.model,
    });
  });

  it("wraps WebLLM lifecycle tasks without changing their payload shape", async () => {
    mocks.requestOffscreenTask.mockImplementation(async (payload) => ({
      task: payload.task,
      state: runtimeState,
    }));

    await initializeWebLlmHostRuntime(runtimeState.model);
    await warmupWebLlmHostRuntime(runtimeState.model);
    await retryWebLlmHostRuntime(runtimeState.model);
    await unloadWebLlmHostRuntime(runtimeState.model);
    await runWebLlmHostLifecycleTask("webllm.unload");

    expect(mocks.requestOffscreenTask).toHaveBeenNthCalledWith(1, {
      task: "webllm.initialize",
      model: runtimeState.model,
    });
    expect(mocks.requestOffscreenTask).toHaveBeenNthCalledWith(2, {
      task: "webllm.warmup",
      model: runtimeState.model,
    });
    expect(mocks.requestOffscreenTask).toHaveBeenNthCalledWith(3, {
      task: "webllm.retry",
      model: runtimeState.model,
    });
    expect(mocks.requestOffscreenTask).toHaveBeenNthCalledWith(4, {
      task: "webllm.unload",
      model: runtimeState.model,
    });
    expect(mocks.requestOffscreenTask).toHaveBeenNthCalledWith(5, {
      task: "webllm.unload",
      model: undefined,
    });
  });

  it("wraps WebLLM generate requests and returns the state/result pair", async () => {
    const input = {
      system: "Translate.",
      prompt: "Hello",
    };
    const generated = {
      text: "Bonjour",
      providerId: "webllm",
      model: runtimeState.model,
    };
    mocks.requestOffscreenTask.mockResolvedValue({
      task: "webllm.generate",
      state: runtimeState,
      result: generated,
    });

    await expect(generateWithWebLlmHostRuntime(input, runtimeState.model)).resolves.toEqual({
      state: runtimeState,
      result: generated,
    });

    expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
      task: "webllm.generate",
      model: runtimeState.model,
      input,
    });
  });

  it("rejects mismatched WebLLM offscreen state responses", async () => {
    mocks.requestOffscreenTask.mockResolvedValue({
      task: "webllm.generate",
      state: runtimeState,
      result: {
        text: "Bonjour",
        providerId: "webllm",
      },
    });

    await expect(getWebLlmHostState(runtimeState.model)).rejects.toThrow(
      "Unexpected WebLLM offscreen state response.",
    );
  });

  it("rejects mismatched WebLLM offscreen generate responses", async () => {
    mocks.requestOffscreenTask.mockResolvedValue({
      task: "webllm.get-state",
      state: runtimeState,
    });

    await expect(
      generateWithWebLlmHostRuntime({ system: "Translate.", prompt: "Hello" }, runtimeState.model),
    ).rejects.toThrow("Unexpected WebLLM offscreen generate response.");
  });
});

describe("WebLLM runtime messaging boundary", () => {
  const webLlmRuntimePath = fileURLToPath(
    new URL("../../../domains/ai/runtime/webllm-runtime.ts", import.meta.url),
  );
  const providerRuntimeClientPath = fileURLToPath(
    new URL("../provider-runtime-client.ts", import.meta.url),
  );
  const webLlmRuntimeSource = readFileSync(webLlmRuntimePath, "utf8");
  const providerRuntimeClientSource = readFileSync(providerRuntimeClientPath, "utf8");

  it("keeps WebLLM runtime domain code away from raw offscreen messaging", () => {
    expect(webLlmRuntimeSource).not.toContain("requestOffscreenTask");
    expect(webLlmRuntimeSource).not.toContain("~/lib/platform/messaging/rpc");
  });

  it("keeps provider runtime facade scoped to execution provider tasks", () => {
    expect(providerRuntimeClientSource).not.toContain("webllm.retry");
  });
});
