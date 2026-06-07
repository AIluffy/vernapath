import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  captureDashboardTargetTab: vi.fn(),
  getActiveTab: vi.fn(),
  getLiveDashboardTargetTab: vi.fn(),
  isDashboardPageUrl: vi.fn(),
  openOrFocusDashboardPage: vi.fn(),
  recordRuntimeFailure: vi.fn(),
  resolveLanguageForTab: vi.fn(),
  switchLanguageForTab: vi.fn(),
}));

vi.mock("~/lib/platform/browser/dashboard-page", () => ({
  isDashboardPageUrl: mocks.isDashboardPageUrl,
  openOrFocusDashboardPage: mocks.openOrFocusDashboardPage,
}));

vi.mock("~/lib/platform/browser/tabs", () => ({
  getActiveTab: mocks.getActiveTab,
}));

vi.mock("~/lib/platform/runtime/dashboard-target", () => ({
  captureDashboardTargetTab: mocks.captureDashboardTargetTab,
  getLiveDashboardTargetTab: mocks.getLiveDashboardTargetTab,
}));

vi.mock("~/lib/platform/runtime/mode-manager", () => ({
  recordRuntimeFailure: mocks.recordRuntimeFailure,
}));

vi.mock("~/lib/platform/messaging/tab-language-runtime", () => ({
  resolveLanguageForTab: mocks.resolveLanguageForTab,
  switchLanguageForTab: mocks.switchLanguageForTab,
}));

describe("language background messages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isDashboardPageUrl.mockReturnValue(false);
    mocks.getActiveTab.mockResolvedValue(null);
    mocks.getLiveDashboardTargetTab.mockResolvedValue(null);
    mocks.captureDashboardTargetTab.mockResolvedValue(null);
    mocks.openOrFocusDashboardPage.mockResolvedValue(undefined);
    mocks.resolveLanguageForTab.mockResolvedValue({
      capability: {
        pageLang: "en",
        supportedLanguages: [],
        confidence: 0.9,
        switchMode: "unknown",
      },
      entries: [],
    });
  });

  it("resolves against the active page tab when runtime sender lacks tab context", async () => {
    const { handleLanguageBackgroundMessage } =
      await import("~/lib/platform/messaging/background/language");
    mocks.getActiveTab.mockResolvedValue({
      id: 42,
      url: "https://example.test/docs",
      title: "Example",
    });

    const response = await handleLanguageBackgroundMessage(
      {
        type: "language.resolve",
        payload: {
          forceFresh: true,
        },
      },
      {},
    );

    expect(response).toEqual({
      ok: true,
      type: "language.resolve",
      data: {
        capability: {
          pageLang: "en",
          supportedLanguages: [],
          confidence: 0.9,
          switchMode: "unknown",
        },
        entries: [],
      },
    });
    expect(mocks.resolveLanguageForTab).toHaveBeenCalledWith(
      {
        tabId: 42,
        url: "https://example.test/docs",
        title: "Example",
      },
      {
        forceFresh: true,
      },
    );
  });

  it("captures the active page tab before opening the dashboard from popup context", async () => {
    const { handleLanguageBackgroundMessage } =
      await import("~/lib/platform/messaging/background/language");
    mocks.getActiveTab.mockResolvedValue({
      id: 42,
      url: "https://example.test/docs",
      title: "Example",
      windowId: 9,
    });

    const response = await handleLanguageBackgroundMessage(
      {
        type: "dashboard.open",
        payload: {
          route: "dashboard",
        },
      },
      {},
    );

    expect(response).toEqual({
      ok: true,
      type: "dashboard.open",
      data: {
        route: "dashboard",
      },
    });
    expect(mocks.captureDashboardTargetTab).toHaveBeenCalledWith({
      id: 42,
      url: "https://example.test/docs",
      title: "Example",
      windowId: 9,
    });
    expect(mocks.openOrFocusDashboardPage).toHaveBeenCalledWith("dashboard");
  });
});
