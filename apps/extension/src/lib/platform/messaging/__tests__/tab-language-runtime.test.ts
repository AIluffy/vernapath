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
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  sendTabMessage: mocks.sendTabMessage,
  createLanguageStatusMessage: vi.fn(),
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

vi.mock("~/lib/domains/language/orchestrator", () => ({
  DEFAULT_FALLBACK_LANGUAGE_CODES: ["en", "fr"],
  resolveLanguageEntries: vi.fn(),
}));

vi.mock("~/lib/support/debug/actions", () => ({
  isDebugActionEnabled: vi.fn(),
}));

vi.mock("~/lib/domains/translation/route-trace", () => ({
  createNativeRouteTrace: vi.fn(),
  createRestoreStartedTrace: vi.fn(),
  getTranslationResultSelectionReason: vi.fn(),
}));

import { resolveLanguageForTab } from "../tab-language-runtime";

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
