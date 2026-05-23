import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getTranslationSettings: vi.fn(),
  requestOffscreenTask: vi.fn(),
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getTranslationSettings: mocks.getTranslationSettings,
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  requestOffscreenTask: mocks.requestOffscreenTask,
}));

import { retryWebLlmOffscreenRuntime } from "../webllm-actions";

describe("WebLLM observability actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTranslationSettings.mockResolvedValue({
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
