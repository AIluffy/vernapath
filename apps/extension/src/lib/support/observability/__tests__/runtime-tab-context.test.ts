import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getActiveTab: vi.fn(),
  getLiveDashboardTargetTab: vi.fn(),
  getTabSessionState: vi.fn(),
  updateTabSessionState: vi.fn(),
  sendTabMessage: vi.fn(),
  resolveLanguageEntries: vi.fn(),
}));

vi.mock("~/lib/platform/browser/tabs", () => ({
  getActiveTab: mocks.getActiveTab,
}));

vi.mock("~/lib/platform/browser/dashboard-page", () => ({
  isDashboardPageUrl: vi.fn(() => false),
}));

vi.mock("~/lib/platform/runtime/dashboard-target", () => ({
  getLiveDashboardTargetTab: mocks.getLiveDashboardTargetTab,
}));

vi.mock("~/lib/platform/runtime/session-state", () => ({
  getTabSessionState: mocks.getTabSessionState,
  updateTabSessionState: mocks.updateTabSessionState,
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  sendTabMessage: mocks.sendTabMessage,
}));

vi.mock("~/lib/domains/language/orchestrator", () => ({
  DEFAULT_FALLBACK_LANGUAGE_CODES: ["en", "fr"],
  resolveLanguageEntries: mocks.resolveLanguageEntries,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    debug: vi.fn(),
    warn: vi.fn(),
  }),
}));

import { resolveCapabilityFromActiveTab } from "../runtime-tab-context";

describe("runtime tab context", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getActiveTab.mockResolvedValue({
      id: 12,
      url: "https://example.test/docs",
      title: "Example",
    });
    mocks.getLiveDashboardTargetTab.mockResolvedValue(null);
    mocks.resolveLanguageEntries.mockReturnValue([]);
  });

  it("uses pre-fallback capability for translated fallback pages", async () => {
    const preFallbackCapability = {
      pageLang: "en",
      supportedLanguages: [],
      switchMode: "unknown",
      confidence: 0.91,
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

    const state = await resolveCapabilityFromActiveTab();

    expect(state.capability).toBe(preFallbackCapability);
    expect(state.entries).toEqual([]);
    expect(mocks.sendTabMessage).not.toHaveBeenCalled();
    expect(mocks.updateTabSessionState).not.toHaveBeenCalled();
  });

  it("recovers translated fallback source language from route traces", async () => {
    mocks.getTabSessionState.mockResolvedValue({
      tabId: 12,
      url: "https://example.test/docs",
      fallbackTranslationState: "translated",
      fallbackTranslationTarget: "zh",
      lastCapability: {
        pageLang: "zh",
        supportedLanguages: [],
        switchMode: "unknown",
        confidence: 0.91,
      },
      lastCapabilityAt: "2026-06-02T00:00:00.000Z",
      latestRouteTrace: {
        requestedSourceLanguage: "en",
        requestedTargetLanguage: "zh",
        attempts: [],
        outcome: "translation-success",
        updatedAt: "2026-06-02T00:00:00.000Z",
      },
      lastUpdatedAt: "2026-06-02T00:00:00.000Z",
    });

    const state = await resolveCapabilityFromActiveTab();

    expect(state.capability).toEqual(
      expect.objectContaining({
        pageLang: "en",
      }),
    );
    expect(mocks.sendTabMessage).not.toHaveBeenCalled();
  });

  it("uses translated fallback capability when the active tab URL gains a hash", async () => {
    const preFallbackCapability = {
      pageLang: "en",
      supportedLanguages: [],
      switchMode: "unknown",
      confidence: 0.91,
    };
    mocks.getActiveTab.mockResolvedValue({
      id: 12,
      url: "https://example.test/docs#section",
      title: "Example",
    });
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

    const state = await resolveCapabilityFromActiveTab();

    expect(state.capability).toBe(preFallbackCapability);
    expect(mocks.sendTabMessage).not.toHaveBeenCalled();
  });

  it("passes tab id into local language resolves", async () => {
    mocks.getTabSessionState.mockResolvedValue(null);
    mocks.sendTabMessage.mockResolvedValue({
      ok: true,
      type: "language.resolve.local",
      data: {
        capability: {
          pageLang: "en",
          supportedLanguages: [],
          switchMode: "unknown",
          confidence: 0.91,
        },
        entries: [],
      },
    });

    await resolveCapabilityFromActiveTab();

    expect(mocks.sendTabMessage).toHaveBeenCalledWith(12, {
      type: "language.resolve.local",
      payload: {
        tabId: 12,
      },
    });
  });
});
