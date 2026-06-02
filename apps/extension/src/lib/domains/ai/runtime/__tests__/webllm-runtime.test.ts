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

  it("keeps WebLLM translation metadata out of the user prompt", async () => {
    const readyState = {
      ...runtimeState,
      state: "ready",
      transport: "official-engine",
    } satisfies StoredWebLlmRuntimeState;
    storageMock.state = readyState;
    offscreenMock.requestOffscreenTask.mockResolvedValue({
      task: "webllm.generate",
      state: readyState,
      result: {
        text: "Bonjour",
        providerId: "webllm",
        model: runtimeState.model,
      },
    });
    const { translateWithWebLlmRuntime } = await import("../webllm-runtime");

    await expect(
      translateWithWebLlmRuntime({
        sourceLang: "en",
        targetLang: "fr",
        text: "Hello",
      }),
    ).resolves.toEqual({
      text: "Bonjour",
      providerId: "webllm",
      model: runtimeState.model,
      raw: undefined,
    });

    expect(offscreenMock.requestOffscreenTask).toHaveBeenCalledWith({
      task: "webllm.generate",
      model: runtimeState.model,
      input: expect.objectContaining({
        system: expect.stringContaining("Target language: fr."),
        prompt: "Hello",
      }),
    });
    const task = offscreenMock.requestOffscreenTask.mock.calls[0]?.[0] as {
      input?: { system?: string; prompt?: string };
    };
    expect(task.input?.system).toContain("Source language: en.");
    expect(task.input?.system).toContain("Return only the translated text.");
    expect(task.input?.prompt).not.toContain("Target language");
    expect(task.input?.prompt).not.toContain("Source language");
  });
});
