import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  handleStorageBackgroundMessage: vi.fn(),
  handleLanguageBackgroundMessage: vi.fn(),
  handleTranslationBackgroundMessage: vi.fn(),
  handleProviderModelsBackgroundMessage: vi.fn(),
  handleOffscreenBackgroundMessage: vi.fn(),
}));

vi.mock("~/lib/platform/messaging/background/storage", () => ({
  canHandleStorageBackgroundMessage: (message: { type: string }) =>
    message.type === "storage.local.proxy",
  handleStorageBackgroundMessage: mocks.handleStorageBackgroundMessage,
}));

vi.mock("~/lib/platform/messaging/background/language", () => ({
  canHandleLanguageBackgroundMessage: (message: { type: string }) =>
    message.type === "language.resolve",
  handleLanguageBackgroundMessage: mocks.handleLanguageBackgroundMessage,
}));

vi.mock("~/lib/platform/messaging/background/translation", () => ({
  canHandleTranslationBackgroundMessage: (message: { type: string }) =>
    message.type === "translation.fallback",
  handleTranslationBackgroundMessage: mocks.handleTranslationBackgroundMessage,
}));

vi.mock("~/lib/platform/messaging/background/provider-models", () => ({
  canHandleProviderModelsBackgroundMessage: (message: { type: string }) =>
    message.type === "provider.models",
  handleProviderModelsBackgroundMessage: mocks.handleProviderModelsBackgroundMessage,
}));

vi.mock("~/lib/platform/messaging/background/offscreen", () => ({
  canHandleOffscreenBackgroundMessage: (message: { type: string }) =>
    message.type === "offscreen.task",
  handleOffscreenBackgroundMessage: mocks.handleOffscreenBackgroundMessage,
}));

describe("background message routing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.handleStorageBackgroundMessage.mockResolvedValue({
      ok: true,
      type: "storage.local.proxy",
      data: {},
    });
    mocks.handleLanguageBackgroundMessage.mockResolvedValue({
      ok: true,
      type: "language.resolve",
      data: {
        capability: { supportedLanguages: [], confidence: 0, switchMode: "unknown" },
        entries: [],
      },
    });
    mocks.handleTranslationBackgroundMessage.mockResolvedValue({
      ok: true,
      type: "translation.fallback",
      data: {
        status: "fallback",
        targetLanguage: "zh",
        capability: { supportedLanguages: [], confidence: 0, switchMode: "unknown" },
        entries: [],
      },
    });
    mocks.handleProviderModelsBackgroundMessage.mockResolvedValue({
      ok: true,
      type: "provider.models",
      data: {
        providerId: "ollama",
        models: [],
      },
    });
    mocks.handleOffscreenBackgroundMessage.mockResolvedValue({
      ok: true,
      type: "offscreen.task",
      data: { task: "webllm.get-state", state: { state: "idle", model: "", supported: false } },
    });
  });

  it("routes language messages into the language handler", async () => {
    const { dispatchBackgroundMessage } = await import("~/lib/platform/messaging/background");

    await dispatchBackgroundMessage({ type: "language.resolve" }, {});

    expect(mocks.handleLanguageBackgroundMessage).toHaveBeenCalledOnce();
    expect(mocks.handleTranslationBackgroundMessage).not.toHaveBeenCalled();
  });

  it("routes translation messages into the translation handler", async () => {
    const { dispatchBackgroundMessage } = await import("~/lib/platform/messaging/background");

    await dispatchBackgroundMessage(
      {
        type: "translation.fallback",
        payload: {
          targetLanguage: "zh",
        },
      },
      {},
    );

    expect(mocks.handleTranslationBackgroundMessage).toHaveBeenCalledOnce();
    expect(mocks.handleLanguageBackgroundMessage).not.toHaveBeenCalled();
  });

  it("routes storage messages into the storage handler", async () => {
    const { dispatchBackgroundMessage } = await import("~/lib/platform/messaging/background");

    await dispatchBackgroundMessage(
      {
        type: "storage.local.proxy",
        payload: {
          operation: "tab-session.update",
          tabId: 7,
          patch: { url: "https://example.test" },
        },
      },
      {},
    );

    expect(mocks.handleStorageBackgroundMessage).toHaveBeenCalledOnce();
    expect(mocks.handleLanguageBackgroundMessage).not.toHaveBeenCalled();
  });

  it("routes offscreen messages into the offscreen handler", async () => {
    const { dispatchBackgroundMessage } = await import("~/lib/platform/messaging/background");

    await dispatchBackgroundMessage(
      {
        type: "offscreen.task",
        payload: {
          task: "webllm.get-state",
        },
      },
      {},
    );

    expect(mocks.handleOffscreenBackgroundMessage).toHaveBeenCalledOnce();
    expect(mocks.handleStorageBackgroundMessage).not.toHaveBeenCalled();
  });

  it("routes provider model messages into the provider model handler", async () => {
    const { dispatchBackgroundMessage } = await import("~/lib/platform/messaging/background");

    await dispatchBackgroundMessage(
      {
        type: "provider.models",
        payload: {
          providerId: "ollama",
        },
      },
      {},
    );

    expect(mocks.handleProviderModelsBackgroundMessage).toHaveBeenCalledOnce();
    expect(mocks.handleTranslationBackgroundMessage).not.toHaveBeenCalled();
  });

  it("does not route removed debug panel messages", async () => {
    const { canHandleBackgroundMessage } = await import("~/lib/platform/messaging/background");

    expect(canHandleBackgroundMessage({ type: "debug.panel.snapshot" } as never)).toBe(false);
    expect(canHandleBackgroundMessage({ type: "debug.panel.clear-page-caches" } as never)).toBe(
      false,
    );
  });

  it("does not claim unrelated messages", async () => {
    const { canHandleBackgroundMessage } = await import("~/lib/platform/messaging/background");

    expect(
      canHandleBackgroundMessage({ type: "language.status", payload: { status: "idle" } }),
    ).toBe(false);
  });
});
