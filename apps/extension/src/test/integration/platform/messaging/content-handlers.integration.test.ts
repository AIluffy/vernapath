import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  addListener: vi.fn(),
  onMessage: vi.fn(),
  messageHandlers: new Map<
    string,
    (message: { type: string; data: unknown; sender: unknown }) => unknown
  >(),
  messageHandler: undefined as
    | ((message: unknown, sender: unknown, sendResponse: (response: unknown) => void) => boolean)
    | undefined,
  getRuntimePolicySettings: vi.fn(),
  resolveSiteLanguageCapability: vi.fn(),
  runTranslationPipeline: vi.fn(),
  promoteRecipeToVerified: vi.fn(),
  pipelineModuleLoaded: vi.fn(),
  recipeCacheModuleLoaded: vi.fn(),
  resolveLanguagePreference: vi.fn(),
  resolveLanguageEntries: vi.fn(),
  updateTabSessionState: vi.fn(),
}));

vi.mock("~/lib/platform/messaging/core", () => ({
  createExtensionMessage: (type: string, data: unknown) =>
    data === undefined ? { type } : { type, payload: data },
  onMessage: mocks.onMessage.mockImplementation(
    (
      type: string,
      handler: (message: { type: string; data: unknown; sender: unknown }) => unknown,
    ) => {
      mocks.messageHandlers.set(type, handler);
      mocks.messageHandler = (message: unknown, sender: unknown, sendResponse) => {
        const extensionMessage = message as { type: string; payload?: unknown };
        const registeredHandler = mocks.messageHandlers.get(extensionMessage.type);
        if (!registeredHandler) {
          return false;
        }

        void Promise.resolve(
          registeredHandler({
            type: extensionMessage.type,
            data: extensionMessage.payload,
            sender,
          }),
        ).then(sendResponse);
        return true;
      };
      return vi.fn();
    },
  ),
}));

vi.mock("~/lib/support/runtime-policy", () => ({
  getRuntimePolicySettings: mocks.getRuntimePolicySettings,
}));

vi.mock("~/lib/domains/language/resolver", () => ({
  resolveSiteLanguageCapability: mocks.resolveSiteLanguageCapability,
}));

vi.mock("~/lib/domains/translation/pipeline", () => {
  mocks.pipelineModuleLoaded();
  return {
    runTranslationPipeline: mocks.runTranslationPipeline,
  };
});

vi.mock("~/lib/domains/language/recipe-cache", () => {
  mocks.recipeCacheModuleLoaded();
  return {
    promoteRecipeToVerified: mocks.promoteRecipeToVerified,
  };
});

vi.mock("~/lib/domains/language/language-preferences", () => ({
  resolveLanguagePreference: mocks.resolveLanguagePreference,
}));

vi.mock("~/lib/domains/language/orchestrator", () => ({
  DEFAULT_FALLBACK_LANGUAGE_CODES: ["en", "fr"],
  resolveLanguageEntries: mocks.resolveLanguageEntries,
}));

vi.mock("~/lib/platform/runtime/session-state", () => ({
  updateTabSessionState: mocks.updateTabSessionState,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  }),
}));

describe("content handlers", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    mocks.messageHandlers.clear();
    mocks.messageHandler = undefined;
    mocks.addListener.mockImplementation((handler) => {
      mocks.messageHandler = handler;
    });
    mocks.getRuntimePolicySettings.mockResolvedValue({
      recipeCacheEnabled: true,
      sourceLanguage: "auto",
      defaultTargetLanguage: "fr",
    });
    mocks.resolveSiteLanguageCapability.mockResolvedValue({
      pageLang: "en",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    });
    mocks.resolveLanguagePreference.mockReturnValue({
      sourceLanguage: "en",
      sourceOrigin: "page",
      targetLanguage: "fr",
      targetOrigin: "settings",
      sameLanguage: false,
    });
    mocks.resolveLanguageEntries.mockReturnValue([]);
    mocks.runTranslationPipeline.mockResolvedValue({
      status: "success",
      provider: "ollama",
      sourceLanguage: "en",
      targetLanguage: "fr",
      translatedNodes: 1,
      mutations: [],
    });
    vi.stubGlobal("browser", {
      runtime: {
        onMessage: {
          addListener: mocks.addListener,
        },
      },
    });
    vi.stubGlobal("window", {
      location: {
        href: "https://example.test/docs",
      },
    });
    vi.stubGlobal("document", {
      body: {},
      documentElement: {},
      title: "Example",
    });
  });

  it("keeps fallback-only modules off the local resolve path", async () => {
    const { registerContentHandlers } = await import("~/lib/platform/messaging/content-handlers");
    registerContentHandlers();

    const handler = mocks.messageHandler;
    expect(handler).toBeDefined();
    const response = await new Promise((resolve) => {
      handler?.(
        {
          type: "language.resolve.local",
          payload: {
            tabId: 12,
          },
        },
        {},
        resolve,
      );
    });

    expect(response).toEqual(
      expect.objectContaining({
        ok: true,
        type: "language.resolve.local",
      }),
    );
    expect(mocks.resolveSiteLanguageCapability).toHaveBeenCalledWith(
      document,
      "https://example.test/docs",
      expect.objectContaining({
        tabId: 12,
        useRecipeCache: true,
      }),
    );
    expect(mocks.pipelineModuleLoaded).not.toHaveBeenCalled();
    expect(mocks.recipeCacheModuleLoaded).not.toHaveBeenCalled();
  });

  it("resolves page source language when local fallback requests omit source", async () => {
    const { registerContentHandlers } = await import("~/lib/platform/messaging/content-handlers");
    registerContentHandlers();

    const handler = mocks.messageHandler;
    expect(handler).toBeDefined();
    const response = await new Promise((resolve) => {
      handler?.(
        {
          type: "translation.fallback.local",
          payload: {
            tabId: 7,
            targetLanguage: "fr",
          },
        },
        {},
        resolve,
      );
    });

    expect(response).toEqual(
      expect.objectContaining({
        ok: true,
        type: "translation.fallback.local",
        data: expect.objectContaining({
          capability: expect.objectContaining({
            pageLang: "en",
          }),
        }),
      }),
    );
    expect(mocks.runTranslationPipeline).toHaveBeenCalledWith(
      {
        targetLanguage: "fr",
        sourceLanguage: "en",
      },
      document,
      expect.objectContaining({
        persistent: true,
        lazy: true,
      }),
    );
  });

  it("publishes fallback translation progress through local language status subscribers", async () => {
    const { registerContentHandlers, subscribeLanguageStatus } =
      await import("~/lib/platform/messaging/content-handlers");
    const statusListener = vi.fn();
    subscribeLanguageStatus(statusListener);
    mocks.runTranslationPipeline.mockImplementation(async (_request, _document, options) => {
      options.onProgress?.({
        state: "running",
        translatedNodes: 1,
        totalNodes: 4,
        percentage: 25,
      });

      return {
        status: "success",
        provider: "ollama",
        sourceLanguage: "en",
        targetLanguage: "fr",
        translatedNodes: 1,
        mutations: [],
      };
    });
    registerContentHandlers();

    const handler = mocks.messageHandler;
    expect(handler).toBeDefined();
    await new Promise((resolve) => {
      handler?.(
        {
          type: "translation.fallback.local",
          payload: {
            tabId: 7,
            targetLanguage: "fr",
          },
        },
        {},
        resolve,
      );
    });

    expect(statusListener).toHaveBeenCalledWith({
      status: "fallback",
      targetLanguage: "fr",
      detail: "Translating page content.",
      translationProgress: {
        state: "running",
        translatedNodes: 1,
        totalNodes: 4,
        percentage: 25,
      },
    });
    expect(mocks.updateTabSessionState).toHaveBeenCalledWith(7, {
      lastLanguageStatus: {
        status: "fallback",
        targetLanguage: "fr",
        detail: "Translating page content.",
        translationProgress: {
          state: "running",
          translatedNodes: 1,
          totalNodes: 4,
          percentage: 25,
        },
      },
    });
  });

  it("uses resolved capability and skips restore for orchestrated local fallback", async () => {
    const { registerContentHandlers } = await import("~/lib/platform/messaging/content-handlers");
    const existingSession = {
      restore: vi.fn(),
    };
    mocks.runTranslationPipeline.mockImplementationOnce(async (_request, _document, options) => {
      options.onSession?.(existingSession);

      return {
        status: "success",
        provider: "ollama",
        sourceLanguage: "en",
        targetLanguage: "fr",
        translatedNodes: 1,
        mutations: [],
      };
    });
    registerContentHandlers();

    const handler = mocks.messageHandler;
    expect(handler).toBeDefined();
    await new Promise((resolve) => {
      handler?.(
        {
          type: "translation.fallback.local",
          payload: {
            targetLanguage: "fr",
          },
        },
        {},
        resolve,
      );
    });
    expect(existingSession.restore).not.toHaveBeenCalled();

    vi.clearAllMocks();
    const resolvedCapability = {
      pageLang: "es",
      supportedLanguages: [],
      confidence: 0.95,
      switchMode: "unknown",
    };
    mocks.getRuntimePolicySettings.mockResolvedValue({
      recipeCacheEnabled: true,
      sourceLanguage: "auto",
      defaultTargetLanguage: "fr",
    });
    mocks.resolveLanguagePreference.mockReturnValue({
      sourceLanguage: "es",
      sourceOrigin: "page",
      targetLanguage: "fr",
      targetOrigin: "settings",
      sameLanguage: false,
    });
    mocks.resolveLanguageEntries.mockReturnValue([]);
    mocks.runTranslationPipeline.mockResolvedValue({
      status: "success",
      provider: "ollama",
      sourceLanguage: "es",
      targetLanguage: "fr",
      translatedNodes: 1,
      mutations: [],
    });

    const response = await new Promise((resolve) => {
      handler?.(
        {
          type: "translation.fallback.local",
          payload: {
            targetLanguage: "fr",
            skipRestore: true,
            resolvedCapability,
          },
        },
        {},
        resolve,
      );
    });

    expect(response).toEqual(
      expect.objectContaining({
        ok: true,
        type: "translation.fallback.local",
      }),
    );
    expect(existingSession.restore).not.toHaveBeenCalled();
    expect(mocks.resolveSiteLanguageCapability).not.toHaveBeenCalled();
    expect(mocks.runTranslationPipeline).toHaveBeenCalledWith(
      {
        targetLanguage: "fr",
        sourceLanguage: "es",
      },
      document,
      expect.objectContaining({
        persistent: true,
        lazy: true,
      }),
    );
  });

  it("skips restore but still resolves capability when only skipRestore is provided", async () => {
    const { registerContentHandlers } = await import("~/lib/platform/messaging/content-handlers");
    const existingSession = {
      restore: vi.fn(),
    };
    mocks.runTranslationPipeline.mockImplementationOnce(async (_request, _document, options) => {
      options.onSession?.(existingSession);

      return {
        status: "success",
        provider: "ollama",
        sourceLanguage: "en",
        targetLanguage: "fr",
        translatedNodes: 1,
        mutations: [],
      };
    });
    registerContentHandlers();

    const handler = mocks.messageHandler;
    expect(handler).toBeDefined();
    await new Promise((resolve) => {
      handler?.(
        {
          type: "translation.fallback.local",
          payload: {
            targetLanguage: "fr",
          },
        },
        {},
        resolve,
      );
    });

    vi.clearAllMocks();
    mocks.resolveSiteLanguageCapability.mockResolvedValue({
      pageLang: "de",
      supportedLanguages: [],
      confidence: 0.92,
      switchMode: "unknown",
    });
    mocks.resolveLanguagePreference.mockReturnValue({
      sourceLanguage: "de",
      sourceOrigin: "page",
      targetLanguage: "fr",
      targetOrigin: "settings",
      sameLanguage: false,
    });
    mocks.resolveLanguageEntries.mockReturnValue([]);
    mocks.runTranslationPipeline.mockResolvedValue({
      status: "success",
      provider: "ollama",
      sourceLanguage: "de",
      targetLanguage: "fr",
      translatedNodes: 1,
      mutations: [],
    });

    await new Promise((resolve) => {
      handler?.(
        {
          type: "translation.fallback.local",
          payload: {
            targetLanguage: "fr",
            skipRestore: true,
          },
        },
        {},
        resolve,
      );
    });

    expect(existingSession.restore).not.toHaveBeenCalled();
    expect(mocks.resolveSiteLanguageCapability).toHaveBeenCalledWith(
      document,
      "https://example.test/docs",
      expect.objectContaining({
        useRecipeCache: true,
      }),
    );
    expect(mocks.runTranslationPipeline).toHaveBeenCalledWith(
      {
        targetLanguage: "fr",
        sourceLanguage: "de",
      },
      document,
      expect.objectContaining({
        persistent: true,
        lazy: true,
      }),
    );
  });
});
