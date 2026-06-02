import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  activatedListener: null as ((activeInfo: { tabId: number }) => void) | null,
  captureDashboardTargetTab: vi.fn(),
  reportSuppressedError: vi.fn(),
  tabsGet: vi.fn(),
  updatedListener: null as
    | ((
        tabId: number,
        changeInfo: { status?: string; title?: string; url?: string },
        tab: { active?: boolean; id?: number; title?: string; url?: string; windowId?: number },
      ) => void)
    | null,
}));

vi.mock("~/lib/platform/runtime/dashboard-target", () => ({
  captureDashboardTargetTab: mocks.captureDashboardTargetTab,
}));

vi.mock("~/lib/support/shared/errors", () => ({
  reportSuppressedError: mocks.reportSuppressedError,
}));

import { registerDashboardTabSync } from "../dashboard-tab-sync";

async function flushPromises() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("dashboard tab sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.activatedListener = null;
    mocks.updatedListener = null;
    mocks.captureDashboardTargetTab.mockResolvedValue(null);
    mocks.tabsGet.mockResolvedValue({
      active: true,
      id: 7,
      title: "Docs",
      url: "https://docs.example.com",
      windowId: 1,
    });

    vi.stubGlobal("browser", {
      tabs: {
        get: mocks.tabsGet,
        onActivated: {
          addListener: vi.fn((listener: (activeInfo: { tabId: number }) => void) => {
            mocks.activatedListener = listener;
          }),
          removeListener: vi.fn(),
        },
        onUpdated: {
          addListener: vi.fn(
            (
              listener: (
                tabId: number,
                changeInfo: { status?: string; title?: string; url?: string },
                tab: {
                  active?: boolean;
                  id?: number;
                  title?: string;
                  url?: string;
                  windowId?: number;
                },
              ) => void,
            ) => {
              mocks.updatedListener = listener;
            },
          ),
          removeListener: vi.fn(),
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("captures activated tabs and refreshes current site summaries", async () => {
    const refresh = vi.fn();
    registerDashboardTabSync(refresh);

    mocks.activatedListener?.({ tabId: 7 });
    await flushPromises();

    expect(mocks.tabsGet).toHaveBeenCalledWith(7);
    expect(mocks.captureDashboardTargetTab).toHaveBeenCalledWith({
      active: true,
      id: 7,
      title: "Docs",
      url: "https://docs.example.com",
      windowId: 1,
    });
    expect(refresh).toHaveBeenCalledWith(true);
  });

  it("refreshes active tab updates without reacting to inactive tabs", async () => {
    const refresh = vi.fn();
    registerDashboardTabSync(refresh);

    mocks.updatedListener?.(
      9,
      { url: "https://example.com/article" },
      { active: true, id: 9, title: "Old", windowId: 1 },
    );
    mocks.updatedListener?.(
      10,
      { url: "https://hidden.example.com" },
      { active: false, id: 10, title: "Hidden", windowId: 1 },
    );
    await flushPromises();

    expect(mocks.captureDashboardTargetTab).toHaveBeenCalledTimes(1);
    expect(mocks.captureDashboardTargetTab).toHaveBeenCalledWith({
      active: true,
      id: 9,
      title: "Old",
      url: "https://example.com/article",
      windowId: 1,
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith(true);
  });
});
