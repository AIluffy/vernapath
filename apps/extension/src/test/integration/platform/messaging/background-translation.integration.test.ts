import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getTabSessionState: vi.fn(),
  updateTabSessionState: vi.fn(),
  recordRuntimeFailure: vi.fn(),
  recordRuntimeSuccess: vi.fn(),
  recordLatestRouteTrace: vi.fn(),
  sendTabMessage: vi.fn(),
  createRestoreResultTrace: vi.fn(),
  createRestoreStartedTrace: vi.fn(),
  getTranslationResultSelectionReason: vi.fn(),
  resolveLanguageEntries: vi.fn(),
}));

vi.mock("~/lib/platform/runtime/session-state", () => ({
  getTabSessionState: mocks.getTabSessionState,
  updateTabSessionState: mocks.updateTabSessionState,
}));

vi.mock("~/lib/platform/runtime/mode-manager", () => ({
  recordRuntimeFailure: mocks.recordRuntimeFailure,
  recordRuntimeSuccess: mocks.recordRuntimeSuccess,
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  recordLatestRouteTrace: mocks.recordLatestRouteTrace,
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  createLanguageStatusMessage: vi.fn((payload) => ({
    type: "language.status",
    payload,
  })),
  sendTabMessage: mocks.sendTabMessage,
}));

vi.mock("~/lib/domains/translation/route-trace", () => ({
  createRestoreResultTrace: mocks.createRestoreResultTrace,
  createRestoreStartedTrace: mocks.createRestoreStartedTrace,
  getTranslationResultSelectionReason: mocks.getTranslationResultSelectionReason,
}));

vi.mock("~/lib/domains/language/orchestrator", () => ({
  DEFAULT_FALLBACK_LANGUAGE_CODES: ["en", "fr"],
  resolveLanguageEntries: mocks.resolveLanguageEntries,
}));

describe("translation background messages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateTabSessionState.mockResolvedValue({
      tabId: 12,
      lastUpdatedAt: "2026-05-21T00:00:00.000Z",
    });
    mocks.createRestoreStartedTrace.mockReturnValue({
      stage: "restore-started",
    });
    mocks.createRestoreResultTrace.mockReturnValue({
      stage: "restore-result",
    });
    mocks.resolveLanguageEntries.mockReturnValue([]);
  });

  it("clears stale fallback state when restore finds no active content session", async () => {
    const { handleTranslationBackgroundMessage } =
      await import("~/lib/platform/messaging/background/translation");
    mocks.getTabSessionState
      .mockResolvedValueOnce({
        fallbackTranslationState: "translated",
        latestRouteTrace: {
          stage: "translated",
        },
      })
      .mockResolvedValueOnce({
        fallbackTranslationState: "restoring",
        activeProvider: "ollama",
        latestRouteTrace: {
          stage: "restore-started",
        },
      });
    mocks.sendTabMessage.mockResolvedValue({
      ok: true,
      type: "translation.restore.local",
      data: {
        restored: false,
      },
    });

    const response = await handleTranslationBackgroundMessage(
      {
        type: "translation.restore",
      },
      {
        tab: {
          id: 12,
          url: "https://example.test/docs",
          title: "Example",
        },
      },
    );

    expect(response).toEqual({
      ok: true,
      type: "translation.restore",
      data: {
        restored: false,
      },
    });
    expect(mocks.updateTabSessionState).toHaveBeenLastCalledWith(
      12,
      expect.objectContaining({
        activeProvider: undefined,
        providerSelectionReason: "No active fallback translation session was found.",
        uiStatus: "idle",
        fallbackTranslationState: "idle",
      }),
    );
  });

  it("reuses an existing fallback translation for the same target language", async () => {
    const { handleTranslationBackgroundMessage } =
      await import("~/lib/platform/messaging/background/translation");
    const preFallbackCapability = {
      pageLang: "en",
      supportedLanguages: [],
      switchMode: "unknown",
      confidence: 0.9,
    };
    mocks.getTabSessionState.mockResolvedValue({
      tabId: 12,
      url: "https://example.test/docs",
      fallbackTranslationState: "translated",
      fallbackTranslationTarget: "zh",
      fallbackTranslationSourceLanguage: "en",
      preFallbackCapability,
      preFallbackCapabilityAt: "2026-06-02T00:00:00.000Z",
      lastUpdatedAt: "2026-06-02T00:00:00.000Z",
    });
    mocks.sendTabMessage.mockImplementation(async (_tabId, message) => {
      if (message.type === "language.status") {
        return {
          ok: true,
          type: "language.status",
          data: message.payload,
        };
      }

      throw new Error(`Unexpected message ${message.type}`);
    });

    const response = await handleTranslationBackgroundMessage(
      {
        type: "translation.fallback",
        payload: {
          targetLanguage: "zh",
        },
      },
      {
        tab: {
          id: 12,
          url: "https://example.test/docs",
          title: "Example",
        },
      },
    );

    expect(response).toEqual({
      ok: true,
      type: "translation.fallback",
      data: {
        status: "fallback",
        targetLanguage: "zh",
        capability: preFallbackCapability,
        entries: [],
      },
    });
    expect(mocks.updateTabSessionState).toHaveBeenCalledWith(12, {
      lastLanguageStatus: {
        status: "fallback",
        targetLanguage: "zh",
        detail: "Page already has this fallback translation.",
      },
    });
    expect(mocks.sendTabMessage).not.toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        type: "translation.restore.local",
      }),
    );
    expect(mocks.sendTabMessage).not.toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        type: "translation.fallback.local",
      }),
    );
  });

  it("stores a clean fallback status after a new fallback translation succeeds", async () => {
    const { handleTranslationBackgroundMessage } =
      await import("~/lib/platform/messaging/background/translation");
    const capability = {
      pageLang: "en",
      supportedLanguages: [],
      switchMode: "unknown",
      confidence: 0.9,
    };
    mocks.getTabSessionState.mockResolvedValue(null);
    mocks.sendTabMessage.mockImplementation(async (_tabId, message) => {
      if (message.type === "language.status") {
        return {
          ok: true,
          type: "language.status",
          data: message.payload,
        };
      }

      if (message.type === "translation.restore.local") {
        return {
          ok: true,
          type: "translation.restore.local",
          data: {
            restored: false,
          },
        };
      }

      if (message.type === "translation.fallback.local") {
        return {
          ok: true,
          type: "translation.fallback.local",
          data: {
            status: "fallback",
            targetLanguage: "zh",
            capability,
            entries: [],
            translationResult: {
              status: "success",
              provider: "wasm-nmt",
              sourceLanguage: "en",
              targetLanguage: "zh",
              translatedNodes: 10,
              mutations: [],
            },
          },
        };
      }

      throw new Error(`Unexpected message ${message.type}`);
    });

    const response = await handleTranslationBackgroundMessage(
      {
        type: "translation.fallback",
        payload: {
          targetLanguage: "zh",
        },
      },
      {
        tab: {
          id: 12,
          url: "https://example.test/docs",
          title: "Example",
        },
      },
    );

    expect(response).toEqual(
      expect.objectContaining({
        ok: true,
        type: "translation.fallback",
      }),
    );
    expect(mocks.updateTabSessionState).toHaveBeenLastCalledWith(
      12,
      expect.objectContaining({
        fallbackTranslationState: "translated",
        fallbackTranslationTarget: "zh",
        lastLanguageStatus: {
          status: "fallback",
          targetLanguage: "zh",
        },
      }),
    );
  });
});
