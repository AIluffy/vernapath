import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => {
  let capturedListener:
    | ((
        message: { type: string; payload: unknown },
        sender: unknown,
        sendResponse: (response: unknown) => void,
      ) => boolean)
    | undefined;

  return {
    onMessage: vi.fn(),
    dispatchExecutionProviderTask: vi.fn(),
    dispatchExecutionTranslate: vi.fn(),
    dispatchExecutionTranslateBatch: vi.fn(),
    runWebLlmOffscreenTask: vi.fn(),
    webLlmRunTask: vi.fn(),
    webLlmTranslate: vi.fn(),
    toExecutionProviderStatusFromAiState: vi.fn(
      (state: { status: string; available: boolean }) => ({
        id: "webllm",
        kind: "browser-runtime",
        label: "WebLLM",
        description: "Browser runtime provider.",
        transport: "browser-direct",
        state: state.status,
        available: state.available,
        detail: "WebLLM is ready.",
        checkedAt: "2026-05-22T00:00:00.000Z",
      }),
    ),
    getListener: () => capturedListener,
    setListener: (listener: typeof capturedListener) => {
      capturedListener = listener;
    },
    browser: {
      runtime: {
        onMessage: {
          addListener: vi.fn((listener: typeof capturedListener) => {
            capturedListener = listener;
          }),
        },
      },
    },
  };
});

vi.mock("~/lib/platform/messaging/core", () => ({
  createExtensionMessage: (type: string, data: unknown) =>
    data === undefined ? { type } : { type, payload: data },
  onMessage: mocks.onMessage.mockImplementation(
    (
      type: string,
      handler: (message: { type: string; data: unknown; sender: unknown }) => unknown,
    ) => {
      mocks.setListener((message, sender, sendResponse) => {
        if (message.type !== type) {
          return false;
        }

        void Promise.resolve(
          handler({
            type: message.type,
            data: message.payload,
            sender,
          }),
        ).then(sendResponse);
        return true;
      });
      return vi.fn();
    },
  ),
}));

vi.mock("~/lib/support/execution-providers/dispatcher", () => ({
  dispatchExecutionProviderTask: mocks.dispatchExecutionProviderTask,
  dispatchExecutionTranslate: mocks.dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch: mocks.dispatchExecutionTranslateBatch,
}));

vi.mock("~/lib/domains/ai/providers/webllm", () => ({
  runWebLlmOffscreenTask: mocks.runWebLlmOffscreenTask,
  webLlmAiProvider: {
    runTask: mocks.webLlmRunTask,
    translate: mocks.webLlmTranslate,
  },
}));

vi.mock("~/lib/support/execution-providers/ai-status", () => ({
  toExecutionProviderStatusFromAiState: mocks.toExecutionProviderStatusFromAiState,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

import { registerOffscreenHandlers } from "~/lib/platform/messaging/offscreen-handlers";

describe("registerOffscreenHandlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.setListener(undefined);
    vi.stubGlobal("browser", mocks.browser);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("forwards provider-owned batch translation requests through the execution dispatcher", async () => {
    mocks.dispatchExecutionTranslateBatch.mockResolvedValue({
      texts: ["bonjour", "monde"],
      providerId: "wasm-nmt",
      transport: "local-runtime",
      executionHost: "offscreen",
      executionMode: "provider-batch",
      registryUrl: "https://cdn.example.test/registry.json",
    });

    registerOffscreenHandlers();

    const listener = mocks.getListener();
    expect(listener).toBeTypeOf("function");

    const sendResponse = vi.fn();
    listener?.(
      {
        type: "offscreen.task.local",
        payload: {
          task: "execution.translate-batch",
          providerId: "wasm-nmt",
          sourceLanguage: "en",
          targetLanguage: "fr",
          texts: ["Hello", "world"],
          providerContext: {
            transport: "local-runtime",
            registryUrl: "https://cdn.example.test/registry.json",
          },
        },
      },
      {},
      sendResponse,
    );

    await vi.waitFor(() => {
      expect(sendResponse).toHaveBeenCalled();
    });

    expect(mocks.dispatchExecutionTranslateBatch).toHaveBeenCalledWith(
      {
        providerId: "wasm-nmt",
        sourceLanguage: "en",
        targetLanguage: "fr",
        texts: ["Hello", "world"],
      },
      {
        transport: "local-runtime",
        registryUrl: "https://cdn.example.test/registry.json",
        currentHost: "offscreen",
      },
    );
    expect(sendResponse).toHaveBeenCalledWith({
      ok: true,
      type: "offscreen.task.local",
      data: {
        task: "execution.translate-batch",
        providerId: "wasm-nmt",
        result: {
          texts: ["bonjour", "monde"],
          providerId: "wasm-nmt",
          transport: "local-runtime",
          executionHost: "offscreen",
          executionMode: "provider-batch",
          registryUrl: "https://cdn.example.test/registry.json",
        },
      },
    });
  });

  it("forwards single-text execution requests with the offscreen host context", async () => {
    mocks.dispatchExecutionTranslate.mockResolvedValue({
      texts: ["hallo"],
      providerId: "gateway",
      transport: "http-api",
      executionHost: "offscreen",
      executionMode: "single",
      model: "openai/gpt-4.1-mini",
      baseUrl: "https://gateway.example.test/v1",
    });

    registerOffscreenHandlers();

    const listener = mocks.getListener();
    expect(listener).toBeTypeOf("function");

    const sendResponse = vi.fn();
    listener?.(
      {
        type: "offscreen.task.local",
        payload: {
          task: "execution.translate",
          providerId: "gateway",
          sourceLanguage: "en",
          targetLanguage: "de",
          text: "hello",
          providerContext: {
            transport: "http-api",
            baseUrl: "https://gateway.example.test/v1",
            model: "openai/gpt-4.1-mini",
          },
        },
      },
      {},
      sendResponse,
    );

    await vi.waitFor(() => {
      expect(sendResponse).toHaveBeenCalled();
    });

    expect(mocks.dispatchExecutionTranslate).toHaveBeenCalledWith(
      {
        providerId: "gateway",
        sourceLanguage: "en",
        targetLanguage: "de",
        text: "hello",
      },
      {
        transport: "http-api",
        baseUrl: "https://gateway.example.test/v1",
        model: "openai/gpt-4.1-mini",
        currentHost: "offscreen",
      },
    );
    expect(sendResponse).toHaveBeenCalledWith({
      ok: true,
      type: "offscreen.task.local",
      data: {
        task: "execution.translate",
        providerId: "gateway",
        result: {
          texts: ["hallo"],
          providerId: "gateway",
          transport: "http-api",
          executionHost: "offscreen",
          executionMode: "single",
          model: "openai/gpt-4.1-mini",
          baseUrl: "https://gateway.example.test/v1",
        },
      },
    });
  });

  it("handles WebLLM provider lifecycle tasks locally in the offscreen host", async () => {
    mocks.webLlmRunTask.mockResolvedValue({
      id: "webllm",
      status: "ready",
      available: true,
      message: "WebLLM is ready.",
      modelId: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      updatedAt: 1_776_705_600_000,
    });

    registerOffscreenHandlers();

    const listener = mocks.getListener();
    expect(listener).toBeTypeOf("function");

    const sendResponse = vi.fn();
    listener?.(
      {
        type: "offscreen.task.local",
        payload: {
          task: "execution.provider-task",
          providerId: "webllm",
          providerTask: "provider.initialize",
          providerContext: {
            transport: "browser-direct",
            model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
          },
        },
      },
      {},
      sendResponse,
    );

    await vi.waitFor(() => {
      expect(sendResponse).toHaveBeenCalled();
    });

    expect(mocks.dispatchExecutionProviderTask).not.toHaveBeenCalled();
    expect(mocks.webLlmRunTask).toHaveBeenCalledWith(
      expect.objectContaining({
        task: "provider.initialize",
        transport: "browser-direct",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        currentHost: "offscreen",
      }),
    );
    expect(sendResponse).toHaveBeenCalledWith({
      ok: true,
      type: "offscreen.task.local",
      data: {
        task: "execution.provider-task",
        providerId: "webllm",
        status: {
          id: "webllm",
          kind: "browser-runtime",
          label: "WebLLM",
          description: "Browser runtime provider.",
          transport: "browser-direct",
          state: "ready",
          available: true,
          detail: "WebLLM is ready.",
          checkedAt: "2026-05-22T00:00:00.000Z",
        },
      },
    });
  });

  it("handles WebLLM translation locally in the offscreen host", async () => {
    mocks.webLlmTranslate.mockResolvedValue({
      text: "bonjour",
      providerId: "webllm",
      model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
    });

    registerOffscreenHandlers();

    const listener = mocks.getListener();
    expect(listener).toBeTypeOf("function");

    const sendResponse = vi.fn();
    listener?.(
      {
        type: "offscreen.task.local",
        payload: {
          task: "execution.translate",
          providerId: "webllm",
          sourceLanguage: "en",
          targetLanguage: "fr",
          text: "hello",
          providerContext: {
            transport: "browser-direct",
            model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
            prompt: "Translate tersely.",
          },
        },
      },
      {},
      sendResponse,
    );

    await vi.waitFor(() => {
      expect(sendResponse).toHaveBeenCalled();
    });

    expect(mocks.dispatchExecutionTranslate).not.toHaveBeenCalled();
    expect(mocks.webLlmTranslate).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceLang: "en",
        targetLang: "fr",
        text: "hello",
        transport: "browser-direct",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        prompt: "Translate tersely.",
        currentHost: "offscreen",
      }),
    );
    expect(sendResponse).toHaveBeenCalledWith({
      ok: true,
      type: "offscreen.task.local",
      data: {
        task: "execution.translate",
        providerId: "webllm",
        result: {
          texts: ["bonjour"],
          providerId: "webllm",
          transport: "browser-direct",
          executionHost: "offscreen",
          executionMode: "single",
          model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        },
      },
    });
  });
});
