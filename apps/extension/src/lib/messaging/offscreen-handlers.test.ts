import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => {
  let capturedListener:
    | ((
        message: { type: string; payload: unknown },
        sender: unknown,
        sendResponse: unknown,
      ) => boolean)
    | undefined;

  return {
    dispatchAiTranslateBatch: vi.fn(),
    dispatchAiProviderTask: vi.fn(),
    buildTranslationProviderContext: vi.fn((_settings: unknown, context: unknown) => context),
    translateBatchWithManagedTranslationProvider: vi.fn(),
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

vi.mock("~/lib/ai/capabilities", () => ({
  isAiProviderId: vi.fn((providerId: string) => providerId === "chatgpt"),
}));

vi.mock("~/lib/ai/dispatcher", () => ({
  dispatchAiProviderTask: mocks.dispatchAiProviderTask,
  dispatchAiTranslateBatch: mocks.dispatchAiTranslateBatch,
}));

vi.mock("~/lib/ai/providers/webllm", () => ({
  runWebLlmOffscreenTask: vi.fn(),
}));

vi.mock("~/lib/translation/providers/base", () => ({
  toTranslationProviderStatusFromAiState: vi.fn((state: { status: string }) => ({
    id: "chatgpt",
    kind: "remote-service",
    label: "ChatGPT",
    description: "",
    transport: "http-api",
    state: state.status,
    available: true,
    detail: "ready",
    checkedAt: new Date().toISOString(),
  })),
}));

vi.mock("~/lib/storage/settings", () => ({
  getSettings: vi.fn(async () => ({
    providerSettings: {},
  })),
}));

vi.mock("~/lib/translation/provider-status", () => ({
  buildTranslationProviderContext: mocks.buildTranslationProviderContext,
  runManagedTranslationProviderTask: vi.fn(),
  translateBatchWithManagedTranslationProvider: mocks.translateBatchWithManagedTranslationProvider,
  toTranslationProviderStatusFromAiState: vi.fn((state: { status: string }) => ({
    id: "chatgpt",
    kind: "remote-service",
    label: "ChatGPT",
    description: "",
    transport: "http-api",
    state: state.status,
    available: true,
    detail: "ready",
    checkedAt: new Date().toISOString(),
  })),
}));

vi.mock("~/lib/shared/logger", () => ({
  createLogger: () => ({
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

import { registerOffscreenHandlers } from "./offscreen-handlers";

describe("registerOffscreenHandlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("browser", mocks.browser);
    mocks.dispatchAiTranslateBatch.mockResolvedValue({
      texts: ["bonjour", "monde"],
    });
    mocks.translateBatchWithManagedTranslationProvider.mockResolvedValue([
      "bonjour local",
      "monde local",
    ]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("forwards the selected providerContext unchanged to translation.batch", async () => {
    registerOffscreenHandlers();

    const listener = mocks.getListener();
    expect(listener).toBeTypeOf("function");

    const sendResponse = vi.fn();
    listener?.(
      {
        type: "offscreen.task.local",
        payload: {
          task: "translation.batch",
          providerId: "chatgpt",
          sourceLanguage: "en",
          targetLanguage: "fr",
          texts: ["Hello", "world"],
          providerContext: {
            transport: "http-api",
            baseUrl: "https://gateway.example/v1/",
            model: "gpt-4o-mini",
          },
        },
      },
      {},
      sendResponse,
    );

    await vi.waitFor(() => {
      expect(sendResponse).toHaveBeenCalled();
    });

    expect(mocks.dispatchAiTranslateBatch).toHaveBeenCalledWith(
      {
        providerId: "chatgpt",
        sourceLang: "en",
        targetLang: "fr",
        texts: ["Hello", "world"],
        model: "gpt-4o-mini",
        baseUrl: "https://gateway.example/v1/",
        transport: "http-api",
      },
      {
        currentHost: "offscreen",
      },
    );

    expect(mocks.dispatchAiTranslateBatch.mock.calls[0]?.[0]).toMatchObject({
      providerId: "chatgpt",
      sourceLang: "en",
      targetLang: "fr",
      texts: ["Hello", "world"],
      model: "gpt-4o-mini",
      baseUrl: "https://gateway.example/v1/",
      transport: "http-api",
    });

    expect(sendResponse).toHaveBeenCalledWith({
      ok: true,
      type: "offscreen.task.local",
      data: {
        task: "translation.batch",
        providerId: "chatgpt",
        translatedTexts: ["bonjour", "monde"],
      },
    });
  });

  it("preserves providerContext for managed offscreen batch execution", async () => {
    registerOffscreenHandlers();

    const listener = mocks.getListener();
    expect(listener).toBeTypeOf("function");

    const sendResponse = vi.fn();
    listener?.(
      {
        type: "offscreen.task.local",
        payload: {
          task: "translation.batch",
          providerId: "wasm-nmt",
          sourceLanguage: "en",
          targetLanguage: "fr",
          texts: ["Hello", "world"],
          providerContext: {
            transport: "local-runtime",
          },
        },
      },
      {},
      sendResponse,
    );

    await vi.waitFor(() => {
      expect(sendResponse).toHaveBeenCalled();
    });

    expect(mocks.buildTranslationProviderContext).toHaveBeenCalledWith(
      { providerSettings: {} },
      {
        transport: "local-runtime",
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
    );
    expect(mocks.translateBatchWithManagedTranslationProvider).toHaveBeenCalledWith(
      "wasm-nmt",
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
        texts: ["Hello", "world"],
      },
      {
        transport: "local-runtime",
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
    );
    expect(sendResponse).toHaveBeenCalledWith({
      ok: true,
      type: "offscreen.task.local",
      data: {
        task: "translation.batch",
        providerId: "wasm-nmt",
        translatedTexts: ["bonjour local", "monde local"],
      },
    });
  });
});
