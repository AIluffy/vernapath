import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getDashboardTargetTabState: vi.fn(),
  reportSuppressedError: vi.fn(),
  setDashboardTargetTabState: vi.fn(),
  tabsGet: vi.fn(),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getDashboardTargetTabState: mocks.getDashboardTargetTabState,
  setDashboardTargetTabState: mocks.setDashboardTargetTabState,
}));

vi.mock("~/lib/platform/browser/dashboard-page", () => ({
  isDashboardPageUrl: (url?: string) => Boolean(url?.includes("/dashboard.html")),
}));

vi.mock("~/lib/support/shared/errors", () => ({
  reportSuppressedError: mocks.reportSuppressedError,
}));

import { getLiveDashboardTargetTab } from "~/lib/platform/runtime/dashboard-target";

describe("dashboard target tab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("browser", {
      tabs: {
        get: mocks.tabsGet,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("clears stale target tabs without reporting noisy errors", async () => {
    mocks.getDashboardTargetTabState.mockResolvedValue({
      tabId: 784335734,
      url: "https://example.com/article",
      title: "Example",
      windowId: 1,
      capturedAt: "2026-05-31T00:00:00.000Z",
    });
    mocks.tabsGet.mockRejectedValue(new Error("No tab with id: 784335734."));

    const result = await getLiveDashboardTargetTab();

    expect(result).toBeNull();
    expect(mocks.setDashboardTargetTabState).toHaveBeenCalledWith(undefined);
    expect(mocks.reportSuppressedError).not.toHaveBeenCalled();
  });
});
