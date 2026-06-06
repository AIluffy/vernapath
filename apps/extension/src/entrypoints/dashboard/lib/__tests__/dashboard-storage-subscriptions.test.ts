import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

type WatchCallback = (newValue?: unknown, oldValue?: unknown) => void;

const mocks = vi.hoisted(() => {
  const watchers: Record<string, WatchCallback | undefined> = {};
  const unwatch = vi.fn();
  return {
    watchers,
    unwatch,
    watch: (key: string) =>
      vi.fn((callback: WatchCallback) => {
        watchers[key] = callback;
        return () => unwatch(key);
      }),
  };
});

vi.mock("~/lib/platform/storage/items", () => ({
  STORAGE_ITEMS: {
    settings: {
      watch: mocks.watch("settings"),
    },
    aiCatalog: {
      watch: mocks.watch("aiCatalog"),
    },
    aiCredentials: {
      watch: mocks.watch("aiCredentials"),
    },
    aiHealth: {
      watch: mocks.watch("aiHealth"),
    },
    state: {
      watch: mocks.watch("state"),
    },
  },
}));

import {
  subscribeAppShellSettings,
  subscribeDashboardSummaryInvalidations,
  subscribeSettingsSummaryInvalidations,
} from "../dashboard-storage-subscriptions";

describe("dashboard storage subscriptions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(mocks.watchers)) {
      delete mocks.watchers[key];
    }
  });

  it("maps app shell settings updates to theme and target language callbacks", () => {
    const onSettings = vi.fn();
    const unsubscribe = subscribeAppShellSettings(onSettings);

    mocks.watchers.settings?.({
      defaultTargetLanguage: "ja",
      themePreference: "dark",
    });

    expect(onSettings).toHaveBeenCalledWith({
      defaultTargetLanguage: "ja",
      themePreference: "dark",
    });

    unsubscribe();
    expect(mocks.unwatch).toHaveBeenCalledWith("settings");
  });

  it("subscribes settings summary invalidations to settings, ai stores, and runtime state changes", () => {
    const onInvalidate = vi.fn();
    subscribeSettingsSummaryInvalidations(onInvalidate);

    mocks.watchers.settings?.({});
    mocks.watchers.aiCatalog?.({});
    mocks.watchers.aiCredentials?.({});
    mocks.watchers.aiHealth?.({});
    mocks.watchers.state?.(
      { webllmRuntimeState: { state: "ready" } },
      { webllmRuntimeState: { state: "initializing" } },
    );

    expect(onInvalidate).toHaveBeenCalledTimes(5);
  });

  it("does not invalidate settings summary when runtime state fingerprint is unchanged", () => {
    const onInvalidate = vi.fn();
    subscribeSettingsSummaryInvalidations(onInvalidate);

    mocks.watchers.state?.(
      {
        lightweightMode: true,
        webllmRuntimeState: { state: "ready", model: "a" },
      },
      {
        lightweightMode: false,
        webllmRuntimeState: { state: "ready", model: "a" },
      },
    );

    expect(onInvalidate).not.toHaveBeenCalled();
  });

  it("subscribes dashboard summary invalidations to settings changes only", () => {
    const onInvalidate = vi.fn();
    const unsubscribe = subscribeDashboardSummaryInvalidations(onInvalidate);

    mocks.watchers.settings?.({});

    expect(onInvalidate).toHaveBeenCalledOnce();
    unsubscribe();
    expect(mocks.unwatch).toHaveBeenCalledWith("settings");
  });
});
