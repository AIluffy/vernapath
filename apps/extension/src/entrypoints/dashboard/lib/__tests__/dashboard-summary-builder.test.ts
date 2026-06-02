import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  buildProviderSummaries: vi.fn(),
  getAppSettingsSnapshot: vi.fn(),
  getBrowserTargetCapabilities: vi.fn(),
  getCapabilityCacheSnapshot: vi.fn(),
  getCapabilitySnapshot: vi.fn(),
  getDismissedDashboardNoticeIds: vi.fn(),
  getExtensionState: vi.fn(),
  getMetricsSnapshot: vi.fn(),
  getRecentLogEvents: vi.fn(),
  getRecipeCacheSnapshot: vi.fn(),
  getSelectedFallbackProviderId: vi.fn(),
  getStoredWebLlmRuntimeState: vi.fn(),
  getTranslationCacheSnapshot: vi.fn(),
  resolveRuntimeMode: vi.fn(),
}));

vi.mock("~/lib/support/app-settings-snapshot", () => ({
  getAppSettingsSnapshot: mocks.getAppSettingsSnapshot,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getDismissedDashboardNoticeIds: mocks.getDismissedDashboardNoticeIds,
  getExtensionState: mocks.getExtensionState,
  getStoredWebLlmRuntimeState: mocks.getStoredWebLlmRuntimeState,
}));

vi.mock("~/lib/platform/runtime/mode-manager", () => ({
  resolveRuntimeMode: mocks.resolveRuntimeMode,
}));

vi.mock("~/lib/support/shared/metrics", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~/lib/support/shared/metrics")>();
  return {
    ...actual,
    getMetricsSnapshot: mocks.getMetricsSnapshot,
  };
});

vi.mock("~/lib/support/shared/logger", () => ({
  getRecentLogEvents: mocks.getRecentLogEvents,
}));

vi.mock("~/lib/domains/language/capability-cache", () => ({
  getCapabilityCacheSnapshot: mocks.getCapabilityCacheSnapshot,
}));

vi.mock("~/lib/domains/language/recipe-cache", () => ({
  getRecipeCacheSnapshot: mocks.getRecipeCacheSnapshot,
}));

vi.mock("~/lib/domains/translation/cache", () => ({
  getTranslationCacheSnapshot: mocks.getTranslationCacheSnapshot,
}));

vi.mock("~/lib/platform/browser/target", () => ({
  getBrowserTargetCapabilities: mocks.getBrowserTargetCapabilities,
}));

vi.mock("~/lib/support/observability/provider-summary", () => ({
  buildProviderSummaries: mocks.buildProviderSummaries,
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getSelectedFallbackProviderId: mocks.getSelectedFallbackProviderId,
}));

vi.mock("~/lib/domains/settings/store", () => ({
  createRecipeSiteHost: (url: string) => new URL(url).host,
}));

vi.mock("../dashboard-capability-snapshot", () => ({
  getCapabilitySnapshot: mocks.getCapabilitySnapshot,
}));

import { getDashboardSummary } from "../dashboard-summary-builder";

describe("dashboard summary builder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAppSettingsSnapshot.mockResolvedValue({
      startupMode: "auto",
      nativeFirst: true,
      defaultTargetLanguage: "fr",
      sourceLanguage: "auto",
      autoSwitchToDefaultLanguage: false,
      showFloatingSwitcher: true,
      disabledRecipeHosts: [],
    });
    mocks.getExtensionState.mockResolvedValue({
      lightweightMode: false,
    });
    mocks.resolveRuntimeMode.mockResolvedValue({
      currentMode: "enhanced",
    });
    mocks.getMetricsSnapshot.mockResolvedValue({
      counters: {},
      durations: {},
      recentProviderSelections: [],
      recentRouteTraces: [],
      translationPerformance: {
        recent: [
          {
            siteHost: "docs.example.com",
            startedAt: "2026-05-24T00:00:00.000Z",
            completedAt: "2026-05-24T00:00:01.000Z",
            status: "success",
            targetLanguage: "fr",
            providerId: "ollama",
            translatedNodes: 3,
            requestedTextCount: 4,
            uniqueTextCount: 3,
            providerTextCount: 2,
            batchCount: 1,
            providerCallCount: 1,
            cacheHits: 1,
            cacheMisses: 2,
            totalDurationMs: 120,
            routePlanningDurationMs: 6,
            domTranslationDurationMs: 100,
            providerDurationMs: 60,
            cacheLookupDurationMs: 4,
            cacheWriteDurationMs: 2,
          },
        ],
      },
      updatedAt: "2026-05-24T00:00:01.000Z",
    });
    mocks.getRecentLogEvents.mockResolvedValue([]);
    mocks.getCapabilityCacheSnapshot.mockResolvedValue({ entries: 0 });
    mocks.getRecipeCacheSnapshot.mockResolvedValue({ entries: 0 });
    mocks.getTranslationCacheSnapshot.mockResolvedValue({ entries: 0 });
    mocks.getStoredWebLlmRuntimeState.mockResolvedValue(null);
    mocks.getDismissedDashboardNoticeIds.mockResolvedValue([]);
    mocks.getSelectedFallbackProviderId.mockReturnValue("ollama");
    mocks.getBrowserTargetCapabilities.mockReturnValue({
      family: "chromium",
      supportsOffscreen: true,
      supportsSidePanel: true,
      supportsBuiltInAi: false,
      supportsWebGpu: true,
      browserNote: "",
      webllmConstraintNote: "",
    });
    mocks.buildProviderSummaries.mockResolvedValue([
      {
        id: "ollama",
        kind: "provider",
        name: "Ollama",
        state: "ready",
        fallbackEligible: true,
      },
    ]);
    mocks.getCapabilitySnapshot.mockResolvedValue({
      targetTab: {
        tabId: 10,
        url: "https://docs.example.com/private/path?token=secret",
        title: "Docs",
        capturedAt: "2026-05-24T00:00:00.000Z",
      },
      liveUrl: "https://docs.example.com/private/path?token=secret",
      liveTitle: "Docs",
      capability: {
        pageLang: "en",
        supportedLanguages: [],
        capabilitySource: "heuristic",
        switchMode: "unknown",
        confidence: 0.7,
      },
      entries: [],
      emptyState: null,
      permissionSummary: {
        hasStorage: true,
        hasActiveTab: true,
        hasTabs: true,
        hasScripting: true,
        hasHostAccess: true,
        missingPermissions: [],
        missingOrigins: [],
        injectable: true,
      },
      activeSession: null,
    });
  });

  it("adds current-site translation performance to the dashboard without leaking the URL path", async () => {
    const summary = await getDashboardSummary();

    expect(summary.translationPerformance).toEqual(
      expect.objectContaining({
        scope: "current-site",
        siteHost: "docs.example.com",
        totalSamples: 1,
        cacheHitRate: 1 / 3,
        successRate: 1,
      }),
    );
    expect(JSON.stringify(summary.translationPerformance)).not.toContain("token=secret");
    expect(JSON.stringify(summary.translationPerformance)).not.toContain("/private/path");
  });
});
