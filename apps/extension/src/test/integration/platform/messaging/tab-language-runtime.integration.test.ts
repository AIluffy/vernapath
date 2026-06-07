import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  sendTabMessage: vi.fn(),
  updateTabSessionState: vi.fn(),
  getTabSessionState: vi.fn(),
  incrementMetric: vi.fn(),
  recordLatestRouteTrace: vi.fn(),
  createLogger: vi.fn(),
  recordRuntimeFailure: vi.fn(),
  recordRuntimeSuccess: vi.fn(),
  getSettings: vi.fn(),
  resolveLanguagePreference: vi.fn(),
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  sendTabMessage: mocks.sendTabMessage,
  createLanguageStatusMessage: vi.fn((payload) => ({
    type: "language.status",
    payload,
  })),
}));

vi.mock("~/lib/platform/runtime/session-state", () => ({
  getTabSessionState: mocks.getTabSessionState,
  updateTabSessionState: mocks.updateTabSessionState,
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  incrementMetric: mocks.incrementMetric,
  recordLatestRouteTrace: mocks.recordLatestRouteTrace,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  }),
}));

vi.mock("~/lib/platform/runtime/mode-manager", () => ({
  recordRuntimeFailure: mocks.recordRuntimeFailure,
  recordRuntimeSuccess: mocks.recordRuntimeSuccess,
}));

vi.mock("~/lib/domains/settings/store", () => ({
  getSettings: mocks.getSettings,
}));

vi.mock("~/lib/domains/language/orchestrator", () => ({
  DEFAULT_FALLBACK_LANGUAGE_CODES: ["en", "fr"],
  resolveLanguageEntries: vi.fn(() => []),
}));

vi.mock("~/lib/domains/language/language-preferences", () => ({
  resolveLanguagePreference: mocks.resolveLanguagePreference,
}));

vi.mock("~/lib/domains/translation/route-trace", () => ({
  createNativeRouteTrace: vi.fn(),
  createRestoreStartedTrace: vi.fn(),
  getTranslationResultSelectionReason: vi.fn(),
}));

import {
  resolveLanguageForTab,
  switchLanguageForTab,
} from "~/lib/platform/messaging/tab-language-runtime";

describe("resolveLanguageForTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sendTabMessage.mockResolvedValue({
      ok: true,
      type: "language.resolve.local",
      data: {
        capability: {
          supportedLanguages: [],
          confidence: 0.9,
          switchMode: "menu",
        },
        entries: [],
      },
    });
    mocks.updateTabSessionState.mockResolvedValue({
      tabId: 12,
      lastUpdatedAt: "2026-04-18T00:00:00.000Z",
    });
  });

  it("passes the concrete tab id into the local resolve request", async () => {
    await resolveLanguageForTab({
      tabId: 12,
      url: "https://example.test/docs",
      title: "Example",
    });

    expect(mocks.sendTabMessage).toHaveBeenCalledWith(12, {
      type: "language.resolve.local",
      payload: {
        tabId: 12,
      },
    });
  });
});

describe("switchLanguageForTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTabSessionState.mockResolvedValue(null);
    mocks.updateTabSessionState.mockResolvedValue({
      tabId: 12,
      lastUpdatedAt: "2026-04-18T00:00:00.000Z",
    });
    mocks.getSettings.mockResolvedValue({
      nativeFirst: false,
      sourceLanguage: "auto",
      defaultTargetLanguage: "fr",
    });
    mocks.resolveLanguagePreference.mockReturnValue({
      sourceLanguage: "en",
      sourceOrigin: "page",
      targetLanguage: "fr",
      targetOrigin: "settings",
      sameLanguage: false,
    });
  });

  it("skips native switching and runs fallback translation when Native First is disabled", async () => {
    const resolvedCapability = {
      pageLang: "en",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    };
    mocks.sendTabMessage.mockImplementation(async (_tabId, message) => {
      if (message.type === "language.status") {
        return {
          ok: true,
          type: "language.status",
          data: message.payload,
        };
      }

      if (message.type === "language.resolve.local") {
        return {
          ok: true,
          type: "language.resolve.local",
          data: {
            capability: resolvedCapability,
            entries: [],
          },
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
            targetLanguage: "fr",
            capability: {
              supportedLanguages: [],
              confidence: 0.9,
              switchMode: "unknown",
            },
            entries: [],
            translationResult: {
              status: "success",
              provider: "microsoft-translator",
              sourceLanguage: "en",
              targetLanguage: "fr",
              translatedNodes: 1,
              mutations: [],
            },
          },
        };
      }

      throw new Error(`Unexpected message ${message.type}`);
    });

    const result = await switchLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs",
        title: "Example",
      },
      "fr",
    );

    expect(result.status).toBe("fallback");
    expect(
      mocks.sendTabMessage.mock.calls.filter(([, message]) => {
        return message.type === "translation.restore.local";
      }),
    ).toHaveLength(1);
    expect(mocks.sendTabMessage).not.toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        type: "language.switch.local",
      }),
    );
    expect(mocks.sendTabMessage).toHaveBeenCalledWith(12, {
      type: "translation.fallback.local",
      payload: {
        tabId: 12,
        targetLanguage: "fr",
        sourceLanguage: "en",
        skipRestore: true,
        resolvedCapability,
      },
    });
    expect(mocks.updateTabSessionState).toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        fallbackTranslationState: "translated",
        fallbackTranslationTarget: "fr",
        lastLanguageStatus: {
          status: "fallback",
          targetLanguage: "fr",
        },
      }),
    );
  });

  it("keeps the pre-native source language when a native switch failure falls back to translation", async () => {
    const resolvedCapability = {
      pageLang: "en",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    };
    const nativeFailureCapability = {
      pageLang: "ja",
      supportedLanguages: [],
      confidence: 0.4,
      switchMode: "dom-click",
    };
    mocks.getSettings.mockResolvedValue({
      nativeFirst: true,
      sourceLanguage: "auto",
      defaultTargetLanguage: "ja",
    });
    mocks.resolveLanguagePreference.mockImplementation(({ capability, targetLanguage }) => {
      const sourceLanguage = capability.pageLang ?? "auto";
      return {
        sourceLanguage,
        sourceOrigin: "page",
        targetLanguage,
        targetOrigin: "explicit",
        sameLanguage: sourceLanguage === targetLanguage,
      };
    });
    mocks.sendTabMessage.mockImplementation(async (_tabId, message) => {
      if (message.type === "language.status") {
        return {
          ok: true,
          type: "language.status",
          data: message.payload,
        };
      }

      if (message.type === "language.resolve.local") {
        return {
          ok: true,
          type: "language.resolve.local",
          data: {
            capability: resolvedCapability,
            entries: [],
          },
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

      if (message.type === "language.switch.local") {
        return {
          ok: true,
          type: "language.switch.local",
          data: {
            status: "failed",
            targetLanguage: "ja",
            capability: nativeFailureCapability,
            entries: [],
            nativeResult: {
              status: "failed",
              targetLanguage: "ja",
              switchMode: "dom-click",
              verification: {
                status: "failed",
                urlMatched: false,
                documentLangMatched: true,
                textSignalChanged: false,
                targetLanguage: "ja",
                finalLanguage: "ja",
                confidence: 0.4,
              },
              capability: nativeFailureCapability,
              failureReason: "Native verification failed.",
            },
          },
        };
      }

      if (message.type === "translation.fallback.local") {
        return {
          ok: true,
          type: "translation.fallback.local",
          data: {
            status: "fallback",
            targetLanguage: "ja",
            capability: resolvedCapability,
            entries: [],
            translationResult: {
              status: "success",
              provider: "wasm-nmt",
              sourceLanguage: "en",
              targetLanguage: "ja",
              translatedNodes: 1,
              mutations: [],
            },
          },
        };
      }

      throw new Error(`Unexpected message ${message.type}`);
    });

    const result = await switchLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs",
        title: "Example",
      },
      "ja",
    );

    expect(result.status).toBe("fallback");
    expect(mocks.sendTabMessage).toHaveBeenCalledWith(12, {
      type: "translation.fallback.local",
      payload: {
        tabId: 12,
        targetLanguage: "ja",
        sourceLanguage: "en",
        skipRestore: true,
        resolvedCapability,
      },
    });
  });

  it("reuses an existing fallback translation for the same target language", async () => {
    const preFallbackCapability = {
      pageLang: "en",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    };
    mocks.getTabSessionState.mockResolvedValue({
      tabId: 12,
      url: "https://example.test/docs",
      title: "Example",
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

    const result = await switchLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs",
        title: "Example",
      },
      "zh",
    );

    expect(result).toEqual({
      status: "fallback",
      targetLanguage: "zh",
      capability: preFallbackCapability,
      entries: [],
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
        type: "language.resolve.local",
      }),
    );
    expect(mocks.sendTabMessage).not.toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        type: "translation.fallback.local",
      }),
    );
  });

  it("recovers legacy translated fallback sessions from route trace source language", async () => {
    const pollutedCapability = {
      pageLang: "zh",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    };
    mocks.getTabSessionState.mockResolvedValue({
      tabId: 12,
      url: "https://example.test/docs",
      title: "Example",
      fallbackTranslationState: "translated",
      fallbackTranslationTarget: "zh",
      lastCapability: pollutedCapability,
      lastCapabilityAt: "2026-06-02T00:00:00.000Z",
      lastSwitchAt: "2026-06-02T00:00:00.000Z",
      latestRouteTrace: {
        requestedSourceLanguage: "en",
        requestedTargetLanguage: "zh",
        attempts: [],
        outcome: "translation-success",
        updatedAt: "2026-06-02T00:00:00.000Z",
      },
      lastUpdatedAt: "2026-06-02T00:00:00.000Z",
    });

    const result = await resolveLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs",
        title: "Example",
      },
      {
        forceFresh: true,
      },
    );

    expect(result.capability).toEqual({
      ...pollutedCapability,
      pageLang: "en",
    });
    expect(mocks.sendTabMessage).not.toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        type: "language.resolve.local",
      }),
    );
    expect(mocks.updateTabSessionState).toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        preFallbackCapability: expect.objectContaining({
          pageLang: "en",
        }),
      }),
    );
  });

  it("keeps fallback source when only the live URL hash changes", async () => {
    const preFallbackCapability = {
      pageLang: "en",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    };
    mocks.getTabSessionState.mockResolvedValue({
      tabId: 12,
      url: "https://example.test/docs",
      title: "Example",
      fallbackTranslationState: "translated",
      fallbackTranslationTarget: "zh",
      fallbackTranslationSourceLanguage: "en",
      preFallbackCapability,
      preFallbackCapabilityAt: "2026-06-02T00:00:00.000Z",
      lastUpdatedAt: "2026-06-02T00:00:00.000Z",
    });

    const result = await resolveLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs#translated-section",
        title: "Example",
      },
      {
        forceFresh: true,
      },
    );

    expect(result.capability).toBe(preFallbackCapability);
    expect(mocks.sendTabMessage).not.toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        type: "language.resolve.local",
      }),
    );
  });

  it("restores and retranslates an existing fallback when the target language changes", async () => {
    const preFallbackCapability = {
      pageLang: "en",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    };
    const translatedSession = {
      tabId: 12,
      url: "https://example.test/docs",
      title: "Example",
      fallbackTranslationState: "translated",
      fallbackTranslationTarget: "zh",
      fallbackTranslationSourceLanguage: "en",
      preFallbackCapability,
      preFallbackCapabilityAt: "2026-06-02T00:00:00.000Z",
      lastUpdatedAt: "2026-06-02T00:00:00.000Z",
    };
    const resolvedCapability = {
      pageLang: "en",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    };
    mocks.getTabSessionState
      .mockResolvedValueOnce(translatedSession)
      .mockResolvedValueOnce(translatedSession)
      .mockResolvedValue(null);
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
            restored: true,
          },
        };
      }

      if (message.type === "language.resolve.local") {
        return {
          ok: true,
          type: "language.resolve.local",
          data: {
            capability: resolvedCapability,
            entries: [],
          },
        };
      }

      if (message.type === "translation.fallback.local") {
        return {
          ok: true,
          type: "translation.fallback.local",
          data: {
            status: "fallback",
            targetLanguage: "fr",
            capability: resolvedCapability,
            entries: [],
            translationResult: {
              status: "success",
              provider: "microsoft-translator",
              sourceLanguage: "en",
              targetLanguage: "fr",
              translatedNodes: 1,
              mutations: [],
            },
          },
        };
      }

      throw new Error(`Unexpected message ${message.type}`);
    });

    const result = await switchLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs",
        title: "Example",
      },
      "fr",
    );

    const messageTypes = mocks.sendTabMessage.mock.calls.map(([, message]) => message.type);
    expect(result.status).toBe("fallback");
    expect(messageTypes.indexOf("translation.restore.local")).toBeLessThan(
      messageTypes.indexOf("language.resolve.local"),
    );
    expect(mocks.sendTabMessage).toHaveBeenCalledWith(12, {
      type: "translation.fallback.local",
      payload: {
        tabId: 12,
        targetLanguage: "fr",
        sourceLanguage: "en",
        skipRestore: true,
        resolvedCapability,
      },
    });
  });

  it("notifies failed fallback translation with provider failure detail", async () => {
    const providerFailureReason =
      "Google Translate Free stopped because the public endpoint failed or returned a block page.";
    const resolvedCapability = {
      pageLang: "en",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    };
    mocks.sendTabMessage.mockImplementation(async (_tabId, message) => {
      if (message.type === "language.status") {
        return {
          ok: true,
          type: "language.status",
          data: message.payload,
        };
      }

      if (message.type === "language.resolve.local") {
        return {
          ok: true,
          type: "language.resolve.local",
          data: {
            capability: resolvedCapability,
            entries: [],
          },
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
            status: "failed",
            targetLanguage: "fr",
            capability: {
              supportedLanguages: [],
              confidence: 0.9,
              switchMode: "unknown",
            },
            entries: [],
            translationResult: {
              status: "failed",
              provider: "google-translate-free",
              sourceLanguage: "en",
              targetLanguage: "fr",
              translatedNodes: 0,
              mutations: [],
              latestRouteTrace: {
                requestedTargetLanguage: "fr",
                selectedProvider: "google-translate-free",
                selectionReason: "Selected Google Translate Free.",
                attempts: [],
                outcome: "translation-failed",
                domTranslationState: "idle",
                detail: "Fallback translation did not mutate any page nodes.",
                primaryFailureReason: providerFailureReason,
                updatedAt: "2026-06-01T00:00:00.000Z",
              },
            },
          },
        };
      }

      throw new Error(`Unexpected message ${message.type}`);
    });

    const result = await switchLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs",
        title: "Example",
      },
      "fr",
    );

    expect(result.status).toBe("failed");
    expect(mocks.sendTabMessage).toHaveBeenCalledWith(12, {
      type: "language.status",
      payload: {
        status: "failed",
        targetLanguage: "fr",
        detail: providerFailureReason,
      },
    });
  });

  it("restores an active fallback before resolving capability for fallback translation", async () => {
    const resolvedCapability = {
      pageLang: "en",
      supportedLanguages: [],
      confidence: 0.9,
      switchMode: "unknown",
    };
    mocks.getTabSessionState.mockResolvedValueOnce(null).mockResolvedValueOnce({
      fallbackTranslationState: "translated",
    });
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
            restored: true,
          },
        };
      }

      if (message.type === "language.resolve.local") {
        return {
          ok: true,
          type: "language.resolve.local",
          data: {
            capability: resolvedCapability,
            entries: [],
          },
        };
      }

      if (message.type === "translation.fallback.local") {
        return {
          ok: true,
          type: "translation.fallback.local",
          data: {
            status: "fallback",
            targetLanguage: "fr",
            capability: {
              supportedLanguages: [],
              confidence: 0.9,
              switchMode: "unknown",
            },
            entries: [],
            translationResult: {
              status: "success",
              provider: "microsoft-translator",
              sourceLanguage: "en",
              targetLanguage: "fr",
              translatedNodes: 1,
              mutations: [],
            },
          },
        };
      }

      throw new Error(`Unexpected message ${message.type}`);
    });

    await switchLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs",
        title: "Example",
      },
      "fr",
    );

    const messageTypes = mocks.sendTabMessage.mock.calls.map(([, message]) => message.type);
    expect(messageTypes.indexOf("translation.restore.local")).toBeLessThan(
      messageTypes.indexOf("language.resolve.local"),
    );
    expect(
      mocks.sendTabMessage.mock.calls.filter(([, message]) => {
        return message.type === "translation.restore.local";
      }),
    ).toHaveLength(1);
    expect(mocks.sendTabMessage).toHaveBeenCalledWith(12, {
      type: "language.resolve.local",
      payload: {
        forceFresh: true,
        tabId: 12,
      },
    });
    expect(mocks.sendTabMessage).toHaveBeenCalledWith(12, {
      type: "translation.fallback.local",
      payload: {
        tabId: 12,
        targetLanguage: "fr",
        sourceLanguage: "en",
        skipRestore: true,
        resolvedCapability,
      },
    });
  });

  it("does not switch or translate when source and target languages are equivalent", async () => {
    mocks.resolveLanguagePreference.mockReturnValue({
      sourceLanguage: "fr",
      sourceOrigin: "page",
      targetLanguage: "fr",
      targetOrigin: "settings",
      sameLanguage: true,
    });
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

      if (message.type === "language.resolve.local") {
        return {
          ok: true,
          type: "language.resolve.local",
          data: {
            capability: {
              pageLang: "fr",
              supportedLanguages: [],
              confidence: 0.9,
              switchMode: "unknown",
            },
            entries: [],
          },
        };
      }

      throw new Error(`Unexpected message ${message.type}`);
    });

    const result = await switchLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs",
        title: "Example",
      },
      "fr",
    );

    expect(result.status).toBe("success");
    expect(result.targetLanguage).toBe("fr");
    expect(mocks.sendTabMessage).not.toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        type: "language.switch.local",
      }),
    );
    expect(mocks.sendTabMessage).not.toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        type: "translation.fallback.local",
      }),
    );
  });

  it("restores an active fallback before same-language short-circuit", async () => {
    mocks.getTabSessionState.mockResolvedValueOnce(null).mockResolvedValueOnce({
      fallbackTranslationState: "translated",
    });
    mocks.resolveLanguagePreference.mockReturnValue({
      sourceLanguage: "fr",
      sourceOrigin: "page",
      targetLanguage: "fr",
      targetOrigin: "settings",
      sameLanguage: true,
    });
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
            restored: true,
          },
        };
      }

      if (message.type === "language.resolve.local") {
        return {
          ok: true,
          type: "language.resolve.local",
          data: {
            capability: {
              pageLang: "fr",
              supportedLanguages: [],
              confidence: 0.9,
              switchMode: "unknown",
            },
            entries: [],
          },
        };
      }

      throw new Error(`Unexpected message ${message.type}`);
    });

    const result = await switchLanguageForTab(
      {
        tabId: 12,
        url: "https://example.test/docs",
        title: "Example",
      },
      "fr",
    );

    const messageTypes = mocks.sendTabMessage.mock.calls.map(([, message]) => message.type);
    expect(messageTypes.indexOf("translation.restore.local")).toBeLessThan(
      messageTypes.indexOf("language.resolve.local"),
    );
    expect(result.status).toBe("success");
    expect(mocks.sendTabMessage).not.toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        type: "translation.fallback.local",
      }),
    );
    expect(mocks.updateTabSessionState).toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        activeProvider: undefined,
        fallbackTranslationState: "idle",
      }),
    );
  });
});
