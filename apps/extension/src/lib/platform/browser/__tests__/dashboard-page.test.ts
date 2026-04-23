import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getURL: vi.fn((path: string) => `chrome-extension://test${path}`),
}));

describe("dashboard page routes", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubGlobal("browser", {
      runtime: {
        getURL: mocks.getURL,
      },
    });
  });

  it("rejects the removed onboarding route", async () => {
    const { normalizeDashboardPageRoute, resolveDashboardPageRouteFromHash } =
      await import("../dashboard-page");

    expect(normalizeDashboardPageRoute("onboarding")).toBe("dashboard");
    expect(resolveDashboardPageRouteFromHash("#/onboarding")).toBe("dashboard");
  });

  it("falls back to dashboard for unknown hashes", async () => {
    const { DEFAULT_DASHBOARD_PAGE_ROUTE, resolveDashboardPageRouteFromHash } =
      await import("../dashboard-page");

    expect(resolveDashboardPageRouteFromHash("#/unknown")).toBe(DEFAULT_DASHBOARD_PAGE_ROUTE);
    expect(resolveDashboardPageRouteFromHash("")).toBe(DEFAULT_DASHBOARD_PAGE_ROUTE);
  });
});
