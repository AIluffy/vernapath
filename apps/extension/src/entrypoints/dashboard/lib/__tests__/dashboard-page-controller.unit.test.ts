import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { DashboardNotice, DashboardSummary } from "../dashboard-summary";

const mocks = vi.hoisted(() => ({
  dashboardInvalidate: null as (() => void) | null,
  dismissDashboardNotice: vi.fn(),
  getDashboardSummary: vi.fn(),
  refreshCurrentPageAnalysis: vi.fn(),
  registerDashboardTabSync: vi.fn(),
  rerunNativeSwitchTest: vi.fn(),
  runQuickLanguageAction: vi.fn(),
  subscribeDashboardSummaryInvalidations: vi.fn(),
  tabRefresh: null as ((forceFresh?: boolean) => void | Promise<void>) | null,
}));

vi.mock("svelte", () => ({
  untrack: <T>(fn: () => T) => fn(),
}));

vi.mock("../dashboard-summary", () => ({
  dismissDashboardNotice: mocks.dismissDashboardNotice,
  getDashboardSummary: mocks.getDashboardSummary,
  refreshCurrentPageAnalysis: mocks.refreshCurrentPageAnalysis,
  rerunNativeSwitchTest: mocks.rerunNativeSwitchTest,
  runQuickLanguageAction: mocks.runQuickLanguageAction,
}));

vi.mock("../dashboard-storage-subscriptions", () => ({
  subscribeDashboardSummaryInvalidations: (onInvalidate: () => void) => {
    mocks.dashboardInvalidate = onInvalidate;
    return mocks.subscribeDashboardSummaryInvalidations();
  },
}));

vi.mock("../dashboard-tab-sync", () => ({
  registerDashboardTabSync: (refresh: (forceFresh?: boolean) => void | Promise<void>) => {
    mocks.tabRefresh = refresh;
    return mocks.registerDashboardTabSync();
  },
}));

import { createDashboardPageController } from "../dashboard-page-controller.svelte";

function createSummary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  const summary: DashboardSummary = {
    emptyState: null,
    generatedAt: "2026-06-07T00:00:00.000Z",
    notices: [],
    pageSummary: {
      capabilitySource: "recipe",
      currentLanguage: "en",
      lastAnalyzedAt: "2026-06-07T00:00:00.000Z",
      localeDriven: true,
      mixed: false,
      pageLanguage: "en",
      serverRegionDriven: false,
      siteClassification: "locale-driven",
      supportedLanguages: [],
      switchMode: "native",
    },
    providerSummary: {
      activeProvider: "WebLLM",
      activeTranslationProvider: "WebLLM",
      nativeSwitchAvailability: "available",
      providers: [],
      routingMode: "native-first",
    },
    quickActions: {
      all: [],
      currentLanguage: "en",
      recommended: [],
    },
    runtimeSnapshot: {
      activeProvider: "webllm",
      capabilityCache: { entries: 0, hits: 0, misses: 0 },
      recipeCache: { entries: 0, hits: 0, misses: 0 },
      runtimeMode: "enhanced",
      siteRecipeDisabled: false,
      translationCache: { entries: 0, hits: 0, misses: 0 },
    },
    settings: {
      activeTranslationProviderId: "webllm",
      autoSwitchToDefaultLanguage: false,
      defaultTargetLanguage: "fr",
      nativeFirst: true,
      sourceLanguage: "auto",
    },
    targetTab: {
      capturedAt: "2026-06-07T00:00:00.000Z",
      tabId: 1,
    },
    timeline: [],
    topBar: {
      appTitle: "VernaPath",
      currentMode: "enhanced",
      runtimeMode: "Enhanced",
      targetTitle: "Example",
      targetUrl: "https://example.com",
    },
    translationPerformance: {} as DashboardSummary["translationPerformance"],
  };

  return {
    ...summary,
    ...overrides,
    pageSummary: {
      ...summary.pageSummary,
      ...overrides.pageSummary,
    },
    providerSummary: {
      ...summary.providerSummary,
      ...overrides.providerSummary,
    },
    quickActions: {
      ...summary.quickActions,
      ...overrides.quickActions,
    },
    settings: {
      ...summary.settings,
      ...overrides.settings,
    },
    topBar: {
      ...summary.topBar,
      ...overrides.topBar,
    },
  };
}

async function flushPromises() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("dashboard page controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.dashboardInvalidate = null;
    mocks.tabRefresh = null;
    vi.stubGlobal("$state", <T>(value: T) => value);
    vi.stubGlobal(
      "$derived",
      Object.assign(<T>(value: T) => value, {
        by: <T>(fn: () => T) => fn(),
      }),
    );
    vi.stubGlobal("document", {
      addEventListener: vi.fn(),
      getElementById: vi.fn(),
      hasFocus: vi.fn(() => true),
      removeEventListener: vi.fn(),
      visibilityState: "visible",
    });
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      clearInterval: vi.fn(),
      removeEventListener: vi.fn(),
      setInterval: vi.fn(() => 1),
    });
    mocks.dismissDashboardNotice.mockResolvedValue(createSummary());
    mocks.getDashboardSummary.mockResolvedValue(createSummary());
    mocks.refreshCurrentPageAnalysis.mockResolvedValue(createSummary());
    mocks.registerDashboardTabSync.mockReturnValue(vi.fn());
    mocks.rerunNativeSwitchTest.mockResolvedValue(createSummary());
    mocks.runQuickLanguageAction.mockResolvedValue(createSummary());
    mocks.subscribeDashboardSummaryInvalidations.mockReturnValue(vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("navigates to settings when the primary action is shown for the empty state", async () => {
    const navigate = vi.fn();
    mocks.getDashboardSummary.mockResolvedValueOnce(
      createSummary({
        emptyState: {
          detail: "No active page.",
          title: "Open a page",
        },
      }),
    );
    const controller = createDashboardPageController(() => ({ navigate }));

    await controller.refreshSummary();
    await controller.runPrimaryAction();

    expect(navigate).toHaveBeenCalledWith("settings");
    expect(mocks.runQuickLanguageAction).not.toHaveBeenCalled();
  });

  it("keeps retry, open-settings, and dismiss notice actions on the same branches", async () => {
    const navigate = vi.fn();
    const onToast = vi.fn();
    const controller = createDashboardPageController(() => ({ navigate, onToast }));
    const notice: DashboardNotice = {
      actions: ["retry-switch", "open-settings", "dismiss"],
      detail: "Provider offline.",
      id: "provider-offline",
      title: "Provider offline",
      tone: "accent",
    };

    await controller.handleNoticeAction(notice, "retry-switch");
    expect(mocks.rerunNativeSwitchTest).toHaveBeenCalledTimes(1);
    expect(onToast).toHaveBeenLastCalledWith({
      description: "Latest switch path retried.",
      title: "Updated",
      variant: "success",
    });

    await controller.handleNoticeAction(notice, "open-settings");
    expect(navigate).toHaveBeenCalledWith("settings");

    await controller.handleNoticeAction(notice, "dismiss");
    expect(mocks.dismissDashboardNotice).toHaveBeenCalledWith("provider-offline");
    expect(onToast).toHaveBeenLastCalledWith({
      description: "Notice dismissed.",
      title: "Updated",
      variant: "success",
    });
  });

  it("runs recommended native and translation quick actions with existing toast text", async () => {
    const onToast = vi.fn();
    const nativeSummary = createSummary({
      quickActions: {
        all: [],
        currentLanguage: "en",
        recommended: [
          {
            active: false,
            available: true,
            code: "fr",
            label: "French",
            mode: "native",
            recommended: true,
          },
        ],
      },
    });
    const translationSummary = createSummary({
      quickActions: {
        all: [],
        currentLanguage: "en",
        recommended: [
          {
            active: false,
            available: true,
            code: "de",
            label: "German",
            mode: "translation",
            recommended: true,
          },
        ],
      },
    });
    const controller = createDashboardPageController(() => ({ navigate: vi.fn(), onToast }));

    mocks.getDashboardSummary.mockResolvedValueOnce(nativeSummary);
    await controller.refreshSummary();
    await controller.runPrimaryAction();
    expect(mocks.runQuickLanguageAction).toHaveBeenLastCalledWith("fr");
    expect(onToast).toHaveBeenLastCalledWith({
      description: "Site language switch requested.",
      title: "Updated",
      variant: "success",
    });

    mocks.getDashboardSummary.mockResolvedValueOnce(translationSummary);
    await controller.refreshSummary();
    await controller.runPrimaryAction();
    expect(mocks.runQuickLanguageAction).toHaveBeenLastCalledWith("de");
    expect(onToast).toHaveBeenLastCalledWith({
      description: "Local translation route requested.",
      title: "Updated",
      variant: "success",
    });
  });

  it("refreshes from polling, storage invalidation, and tab sync callbacks", async () => {
    const cleanup = createDashboardPageController(() => ({ navigate: vi.fn() })).mount();
    await flushPromises();
    expect(mocks.getDashboardSummary).toHaveBeenCalledWith({ forceFresh: true });

    mocks.getDashboardSummary.mockClear();
    const intervalCallback = vi.mocked(window.setInterval).mock.calls[0]?.[0];
    intervalCallback?.();
    await flushPromises();
    expect(mocks.getDashboardSummary).toHaveBeenCalledWith({ forceFresh: false });

    mocks.getDashboardSummary.mockClear();
    mocks.dashboardInvalidate?.();
    await flushPromises();
    expect(mocks.getDashboardSummary).toHaveBeenCalledWith({ forceFresh: true });

    mocks.getDashboardSummary.mockClear();
    await mocks.tabRefresh?.(false);
    expect(mocks.getDashboardSummary).toHaveBeenCalledWith({ forceFresh: false });

    cleanup();
    expect(window.clearInterval).toHaveBeenCalledWith(1);
  });
});
