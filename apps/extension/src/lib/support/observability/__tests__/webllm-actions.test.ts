import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getSettings: vi.fn(),
  requestOffscreenTask: vi.fn(),
}));

vi.mock("~/lib/platform/storage/settings", () => ({
  getSettings: mocks.getSettings,
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  requestOffscreenTask: mocks.requestOffscreenTask,
}));

import { retryWebLlmOffscreenRuntime } from "../webllm-actions";

describe("WebLLM observability actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSettings.mockResolvedValue({
      preferredWebllmModel: "SmolLM2-360M-Instruct-q4f16_1-MLC",
    });
  });

  it("retries WebLLM through the dedicated offscreen retry task", async () => {
    await retryWebLlmOffscreenRuntime();

    expect(mocks.requestOffscreenTask).toHaveBeenCalledWith({
      task: "webllm.retry",
      model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
    });
  });
});
