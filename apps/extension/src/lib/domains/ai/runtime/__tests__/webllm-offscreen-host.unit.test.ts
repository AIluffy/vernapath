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

vi.mock("~/lib/platform/browser/target", () => ({
  supportsWebGpu: () => true,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  addWebLlmCachedModel: vi.fn(),
  getStoredWebLlmRuntimeState: storageMock.getStoredWebLlmRuntimeState,
  removeWebLlmCachedModel: vi.fn(),
  setStoredWebLlmRuntimeState: storageMock.setStoredWebLlmRuntimeState,
}));

vi.mock("~/lib/domains/ai/runtime/browser-ai-webllm", () => ({
  captureBrowserAiWebLlmDiagnostics: vi.fn(),
  createBrowserAiWebLlmModel: vi.fn(),
  generateBrowserAiWebLlmText: vi.fn(),
  initializeBrowserAiWebLlmModel: vi.fn(),
  isBrowserAiWebLlmModelReady: vi.fn(() => false),
  unloadBrowserAiWebLlmModel: vi.fn(),
}));

vi.mock("~/lib/support/shared/errors", () => ({
  reportSuppressedError: vi.fn(),
}));

const readyState = {
  state: "download-required",
  model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  supported: true,
  host: "offscreen",
  hostSessionId: "offscreen-test",
  hostCheckedAt: "2026-05-31T00:00:00.000Z",
  transport: "none",
  updatedAt: "2026-05-31T00:00:00.000Z",
} satisfies StoredWebLlmRuntimeState;

describe("WebLLM offscreen host runtime state", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storageMock.state = { ...readyState };
  });

  it("does not persist unchanged state during status refreshes", async () => {
    const { getWebLlmHostState } = await import("../webllm-offscreen-host");

    await getWebLlmHostState(readyState.model);
    storageMock.setStoredWebLlmRuntimeState.mockClear();

    await getWebLlmHostState(readyState.model);

    expect(storageMock.setStoredWebLlmRuntimeState).not.toHaveBeenCalled();
  });
});
