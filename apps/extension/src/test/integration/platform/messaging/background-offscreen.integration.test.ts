import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  dispatchExecutionProviderTask: vi.fn(),
  dispatchExecutionTranslate: vi.fn(),
  dispatchExecutionTranslateBatch: vi.fn(),
  runOffscreenTask: vi.fn(),
  recordRuntimeSuccess: vi.fn(),
  recordRuntimeFailure: vi.fn(),
  loggerInfo: vi.fn(),
}));

vi.mock("~/lib/support/execution-providers/dispatcher", () => ({
  dispatchExecutionProviderTask: mocks.dispatchExecutionProviderTask,
  dispatchExecutionTranslate: mocks.dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch: mocks.dispatchExecutionTranslateBatch,
}));

vi.mock("~/lib/platform/browser/offscreen", () => ({
  runOffscreenTask: mocks.runOffscreenTask,
}));

vi.mock("~/lib/platform/runtime/mode-manager", () => ({
  recordRuntimeSuccess: mocks.recordRuntimeSuccess,
  recordRuntimeFailure: mocks.recordRuntimeFailure,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    debug: vi.fn(),
    error: vi.fn(),
    info: mocks.loggerInfo,
    warn: vi.fn(),
  }),
}));

import { handleOffscreenBackgroundMessage } from "~/lib/platform/messaging/background/offscreen";

describe("background offscreen message handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.recordRuntimeSuccess.mockResolvedValue(undefined);
    mocks.recordRuntimeFailure.mockResolvedValue(undefined);
  });

  it("executes provider lifecycle tasks in the background host context", async () => {
    mocks.dispatchExecutionProviderTask.mockResolvedValue({
      providerId: "ollama",
      executionHost: "background",
      status: {
        id: "ollama",
        kind: "local-server",
        label: "Ollama",
        description: "Local server provider.",
        transport: "http-api",
        state: "ready",
        available: true,
        detail: "Ready.",
        checkedAt: "2026-04-20T00:00:00.000Z",
      },
    });

    const response = await handleOffscreenBackgroundMessage({
      type: "offscreen.task",
      payload: {
        task: "execution.provider-task",
        providerId: "ollama",
        providerTask: "provider.get-status",
        providerContext: {
          transport: "http-api",
          baseUrl: "http://127.0.0.1:11434",
        },
      },
    });

    expect(mocks.dispatchExecutionProviderTask).toHaveBeenCalledWith(
      "provider.get-status",
      "ollama",
      {
        transport: "http-api",
        baseUrl: "http://127.0.0.1:11434",
        currentHost: "background",
      },
    );
    expect(response).toEqual({
      ok: true,
      type: "offscreen.task",
      data: {
        task: "execution.provider-task",
        providerId: "ollama",
        status: {
          id: "ollama",
          kind: "local-server",
          label: "Ollama",
          description: "Local server provider.",
          transport: "http-api",
          state: "ready",
          available: true,
          detail: "Ready.",
          checkedAt: "2026-04-20T00:00:00.000Z",
        },
      },
    });
    expect(mocks.runOffscreenTask).not.toHaveBeenCalled();
    expect(mocks.loggerInfo).not.toHaveBeenCalled();
  });

  it("executes single-text translation tasks in the background host context", async () => {
    mocks.dispatchExecutionTranslate.mockResolvedValue({
      texts: ["你好"],
      providerId: "ollama",
      transport: "http-api",
      executionHost: "background",
      executionMode: "single",
      baseUrl: "http://127.0.0.1:11434",
      model: "llama3.2:3b",
    });

    await handleOffscreenBackgroundMessage({
      type: "offscreen.task",
      payload: {
        task: "execution.translate",
        providerId: "ollama",
        sourceLanguage: "en",
        targetLanguage: "zh",
        text: "hello",
        providerContext: {
          transport: "http-api",
          baseUrl: "http://127.0.0.1:11434",
          model: "llama3.2:3b",
        },
      },
    });

    expect(mocks.dispatchExecutionTranslate).toHaveBeenCalledWith(
      {
        providerId: "ollama",
        sourceLanguage: "en",
        targetLanguage: "zh",
        text: "hello",
      },
      {
        transport: "http-api",
        baseUrl: "http://127.0.0.1:11434",
        model: "llama3.2:3b",
        currentHost: "background",
      },
    );
    expect(mocks.runOffscreenTask).not.toHaveBeenCalled();
  });

  it("executes batch translation tasks in the background host context", async () => {
    mocks.dispatchExecutionTranslateBatch.mockResolvedValue({
      texts: ["你好", "世界"],
      providerId: "ollama",
      transport: "http-api",
      executionHost: "background",
      executionMode: "provider-batch",
      baseUrl: "http://127.0.0.1:11434",
      model: "llama3.2:3b",
    });

    await handleOffscreenBackgroundMessage({
      type: "offscreen.task",
      payload: {
        task: "execution.translate-batch",
        providerId: "ollama",
        sourceLanguage: "en",
        targetLanguage: "zh",
        texts: ["hello", "world"],
        providerContext: {
          transport: "http-api",
          baseUrl: "http://127.0.0.1:11434",
          model: "llama3.2:3b",
        },
      },
    });

    expect(mocks.dispatchExecutionTranslateBatch).toHaveBeenCalledWith(
      {
        providerId: "ollama",
        sourceLanguage: "en",
        targetLanguage: "zh",
        texts: ["hello", "world"],
      },
      {
        transport: "http-api",
        baseUrl: "http://127.0.0.1:11434",
        model: "llama3.2:3b",
        currentHost: "background",
      },
    );
    expect(mocks.runOffscreenTask).not.toHaveBeenCalled();
  });
});
