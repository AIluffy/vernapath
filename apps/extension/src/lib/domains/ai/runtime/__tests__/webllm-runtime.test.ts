import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";

const storageMock = vi.hoisted(() => ({
  state: null as StoredWebLlmRuntimeState | null,
  getStoredWebLlmRuntimeState: vi.fn(async () => storageMock.state),
  setStoredWebLlmRuntimeState: vi.fn(async (state: StoredWebLlmRuntimeState) => {
    storageMock.state = state;
    return { webllmRuntimeState: state };
  }),
}));

const offscreenMock = vi.hoisted(() => ({
  requestOffscreenTask: vi.fn(),
}));

vi.mock("~/lib/platform/browser/target", () => ({
  supportsWebGpu: () => true,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredWebLlmRuntimeState: storageMock.getStoredWebLlmRuntimeState,
  setStoredWebLlmRuntimeState: storageMock.setStoredWebLlmRuntimeState,
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  requestOffscreenTask: offscreenMock.requestOffscreenTask,
}));

const runtimeState = {
  state: "download-required",
  model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  supported: true,
  host: "offscreen",
  hostSessionId: "offscreen-test",
  hostCheckedAt: "2026-05-31T00:00:00.000Z",
  transport: "none",
  updatedAt: "2026-05-31T00:00:00.000Z",
} satisfies StoredWebLlmRuntimeState;

describe("WebLLM background runtime state", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storageMock.state = { ...runtimeState };
    offscreenMock.requestOffscreenTask.mockResolvedValue({
      task: "webllm.get-state",
      state: { ...runtimeState },
    });
  });

  it("does not persist unchanged state during status refreshes", async () => {
    const { getWebLlmRuntimeState } = await import("../webllm-runtime");

    await getWebLlmRuntimeState(runtimeState.model);
    storageMock.setStoredWebLlmRuntimeState.mockClear();

    await getWebLlmRuntimeState(runtimeState.model);

    expect(storageMock.setStoredWebLlmRuntimeState).not.toHaveBeenCalled();
  });
});
