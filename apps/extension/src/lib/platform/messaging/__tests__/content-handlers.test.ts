import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  addListener: vi.fn(),
  messageHandler: undefined as
    | ((message: unknown, sender: unknown, sendResponse: (response: unknown) => void) => boolean)
    | undefined,
  getSettings: vi.fn(),
  resolveSiteLanguageCapability: vi.fn(),
  runTranslationPipeline: vi.fn(),
  resolveLanguagePreference: vi.fn(),
  resolveLanguageEntries: vi.fn(),
}));

vi.mock("~/lib/platform/storage/settings", () => ({
  getSettings: mocks.getSettings,
}));

vi.mock("~/lib/domains/language/resolver", () => ({
  resolveSiteLanguageCapability: mocks.resolveSiteLanguageCapability,
}));

vi.mock("~/lib/domains/translation/pipeline", () => ({
  runTranslationPipeline: mocks.runTranslationPipeline,
}));

vi.mock("~/lib/domains/language/language-preferences", () => ({
  resolveLanguagePreference: mocks.resolveLanguagePreference,
}));

vi.mock("~/lib/domains/language/orchestrator", () => ({
  DEFAULT_FALLBACK_LANGUAGE_CODES: ["en", "fr"],
  resolveLanguageEntries: mocks.resolveLanguageEntries,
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
    mocks.addListener.mockImplementation((handler) => {
      mocks.messageHandler = handler;
    });
    mocks.getSettings.mockResolvedValue({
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

  it("resolves page source language when local fallback requests omit source", async () => {
    const { registerContentHandlers } = await import("../content-handlers");
    registerContentHandlers();

    const handler = mocks.messageHandler;
    expect(handler).toBeDefined();
    const response = await new Promise((resolve) => {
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

    expect(response).toEqual(
      expect.objectContaining({
        ok: true,
        type: "translation.fallback.local",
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
    const { registerContentHandlers, subscribeLanguageStatus } = await import("../content-handlers");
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
  });
});
