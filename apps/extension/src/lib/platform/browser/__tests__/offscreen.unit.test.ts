import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getContexts: vi.fn(),
  createDocument: vi.fn(),
  getURL: vi.fn((path: string) => `chrome-extension://test${path}`),
  sendExtensionProtocolMessage: vi.fn(),
}));

const ASYNC_RESPONSE_CHANNEL_CLOSED_ERROR =
  "A listener indicated an asynchronous response by returning true, but " +
  "the message channel closed before a response was received.";
const transientStartupChannelErrors = [
  "Could not establish connection. Receiving end does not exist.",
  ASYNC_RESPONSE_CHANNEL_CLOSED_ERROR,
] as const;

vi.mock("~/lib/platform/messaging/core", () => ({
  sendExtensionProtocolMessage: mocks.sendExtensionProtocolMessage,
}));

describe("offscreen browser bridge", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getContexts.mockResolvedValue([]);
    mocks.createDocument.mockResolvedValue(undefined);
    vi.stubGlobal("browser", {
      runtime: {
        getURL: mocks.getURL,
        sendMessage: vi.fn(),
      },
    });
    vi.stubGlobal("chrome", {
      runtime: {
        getContexts: mocks.getContexts,
      },
      offscreen: {
        createDocument: mocks.createDocument,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(transientStartupChannelErrors)(
    "retries transient startup channel failures after creating the offscreen document",
    async (errorMessage) => {
      mocks.sendExtensionProtocolMessage
        .mockRejectedValueOnce(new Error(errorMessage))
        .mockResolvedValueOnce({
          ok: true,
          data: {
            task: "execution.provider-task",
            providerId: "wasm-nmt",
            status: {
              id: "wasm-nmt",
              kind: "wasm-runtime",
              label: "WASM NMT",
              description: "Offline provider.",
              transport: "local-runtime",
              state: "ready",
              available: true,
              detail: "Ready.",
              checkedAt: "2026-05-31T00:00:00.000Z",
            },
          },
        });

      const { runOffscreenTask } = await import("../offscreen");

      const result = await runOffscreenTask({
        task: "execution.provider-task",
        providerId: "wasm-nmt",
        providerTask: "provider.get-status",
        providerContext: {
          transport: "local-runtime",
        },
      });

      expect(mocks.createDocument).toHaveBeenCalledOnce();
      expect(mocks.sendExtensionProtocolMessage).toHaveBeenCalledTimes(2);
      expect(result).toMatchObject({
        task: "execution.provider-task",
        providerId: "wasm-nmt",
      });
    },
  );

  it("waits through delayed offscreen listener registration during extension startup", async () => {
    const delayedRegistrationError = new Error(transientStartupChannelErrors[0]);

    mocks.sendExtensionProtocolMessage
      .mockRejectedValueOnce(delayedRegistrationError)
      .mockRejectedValueOnce(delayedRegistrationError)
      .mockRejectedValueOnce(delayedRegistrationError)
      .mockResolvedValueOnce({
        ok: true,
        data: {
          task: "webllm.get-state",
          state: {
            state: "download-required",
            model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
            supported: true,
            host: "offscreen",
            transport: "none",
            updatedAt: "2026-05-31T00:00:00.000Z",
          },
        },
      });

    const { runOffscreenTask } = await import("../offscreen");

    const result = await runOffscreenTask({
      task: "webllm.get-state",
      model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    });

    expect(mocks.createDocument).toHaveBeenCalledOnce();
    expect(mocks.sendExtensionProtocolMessage).toHaveBeenCalledTimes(4);
    expect(result).toMatchObject({
      task: "webllm.get-state",
      state: {
        state: "download-required",
        model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
      },
    });
  });
});
