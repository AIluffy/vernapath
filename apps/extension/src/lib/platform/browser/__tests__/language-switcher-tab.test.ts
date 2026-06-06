import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getActiveTab: vi.fn(),
  tabsUpdate: vi.fn(),
}));

vi.mock("~/lib/platform/browser/tabs", () => ({
  getActiveTab: mocks.getActiveTab,
}));

vi.stubGlobal("browser", {
  tabs: {
    update: mocks.tabsUpdate,
  },
});

import { focusActiveTabForLanguageSwitcher } from "../language-switcher-tab";

describe("language switcher tab facade", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports a missing tab when there is no active tab id", async () => {
    mocks.getActiveTab.mockResolvedValue({});

    await expect(focusActiveTabForLanguageSwitcher()).resolves.toEqual({
      status: "missing-tab",
    });
    expect(mocks.tabsUpdate).not.toHaveBeenCalled();
  });

  it("focuses the active tab when a tab id is available", async () => {
    mocks.getActiveTab.mockResolvedValue({ id: 42 });

    await expect(focusActiveTabForLanguageSwitcher()).resolves.toEqual({
      status: "focused",
    });
    expect(mocks.tabsUpdate).toHaveBeenCalledWith(42, { active: true });
  });
});
