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
    dispatchExecutionProviderTask: vi.fn(),
    dispatchExecutionTranslate: vi.fn(),
    dispatchExecutionTranslateBatch: vi.fn(),
    runWebLlmOffscreenTask: vi.fn(),
    getListener: () => capturedListener,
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

vi.mock("~/lib/support/execution-providers/dispatcher", () => ({
  dispatchExecutionProviderTask: mocks.dispatchExecutionProviderTask,
  dispatchExecutionTranslate: mocks.dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch: mocks.dispatchExecutionTranslateBatch,
}));

vi.mock("~/lib/domains/ai/providers/webllm", () => ({
  runWebLlmOffscreenTask: mocks.runWebLlmOffscreenTask,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

import { registerOffscreenHandlers } from "../offscreen-handlers";

describe("registerOffscreenHandlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("forwards provider lifecycle tasks through the execution dispatcher", async () => {
    mocks.dispatchExecutionProviderTask.mockResolvedValue({
      providerId: "webllm",
      executionHost: "offscreen",
      status: {
        id: "webllm",
        kind: "browser-runtime",
        label: "WebLLM",
        description: "Browser runtime provider.",
        transport: "browser-direct",
        state: "initializing",
        available: false,
        detail: "Loading runtime.",
        checkedAt: "2026-04-18T00:00:00.000Z",
      },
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

    expect(mocks.dispatchExecutionProviderTask).toHaveBeenCalledWith(
      "provider.initialize",
      "webllm",
      {
        transport: "browser-direct",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        currentHost: "offscreen",
      },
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
          state: "initializing",
          available: false,
          detail: "Loading runtime.",
          checkedAt: "2026-04-18T00:00:00.000Z",
        },
      },
    });
  });
});
