import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  requestOffscreenTask: vi.fn(),
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  requestOffscreenTask: mocks.requestOffscreenTask,
}));

import {
  getProviderRuntimeStatus,
  initializeProviderRuntime,
  runProviderRuntimeTask,
  warmupProviderRuntime,
} from "../provider-runtime-client";

describe("provider runtime client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requestOffscreenTask.mockResolvedValue({
      task: "execution.provider-task",
      providerId: "webllm",
      status: {
        id: "webllm",
        state: "ready",
      },
    });
  });

  it("wraps provider runtime status requests with the existing offscreen task payload", async () => {
    await getProviderRuntimeStatus("webllm", {
      enabled: true,
      sourceLanguage: "en",
      targetLanguage: "zh-CN",
    });

    expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
      task: "execution.provider-task",
      providerId: "webllm",
      providerTask: "provider.get-status",
      providerContext: {
        enabled: true,
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
    });
  });

  it("wraps initialize and warmup requests without changing the message shape", async () => {
    await initializeProviderRuntime("wasm-nmt", {
      sourceLanguage: "en",
      targetLanguage: "ja",
    });
    await warmupProviderRuntime("webllm");

    expect(mocks.requestOffscreenTask).toHaveBeenNthCalledWith(1, {
      task: "execution.provider-task",
      providerId: "wasm-nmt",
      providerTask: "provider.initialize",
      providerContext: {
        sourceLanguage: "en",
        targetLanguage: "ja",
      },
    });
    expect(mocks.requestOffscreenTask).toHaveBeenNthCalledWith(2, {
      task: "execution.provider-task",
      providerId: "webllm",
      providerTask: "provider.warmup",
      providerContext: undefined,
    });
  });

  it("keeps the generic task facade available for explicit runtime tasks", async () => {
    await runProviderRuntimeTask("provider.get-status", "wasm-nmt");

    expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
      task: "execution.provider-task",
      providerId: "wasm-nmt",
      providerTask: "provider.get-status",
      providerContext: undefined,
    });
  });
});
