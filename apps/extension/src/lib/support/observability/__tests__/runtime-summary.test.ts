import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  buildPageRouteExplanation: vi.fn(),
  buildProviderSummaries: vi.fn(),
  buildReleaseChecklist: vi.fn(),
  buildVerificationHighlights: vi.fn(),
  getAppSettingsSnapshot: vi.fn(),
  getBrowserTargetCapabilities: vi.fn(),
  getCapabilityCacheSnapshot: vi.fn(),
  getExtensionState: vi.fn(),
  getActiveTranslationProviderExecutionIds: vi.fn(),
  getMetricsSnapshot: vi.fn(),
  getPermissionStatusSummary: vi.fn(),
  getRecentLogEvents: vi.fn(),
  getRecipeCacheSnapshot: vi.fn(),
  getActiveTranslationProviderId: vi.fn(),
  getStoredWasmNmtRuntimeState: vi.fn(),
  getStoredWebLlmCachedModels: vi.fn(),
  getStoredWebLlmRuntimeState: vi.fn(),
  getTranslationCacheSnapshot: vi.fn(),
  listTabSessionStates: vi.fn(),
  resolveCapabilityFromActiveTab: vi.fn(),
  resolveLanguagePreference: vi.fn(),
  resolveRuntimeMode: vi.fn(),
  storeRecentProviderSummary: vi.fn(),
}));

vi.mock("~/lib/platform/browser/permissions", () => ({
  getPermissionStatusSummary: mocks.getPermissionStatusSummary,
}));

vi.mock("~/lib/platform/browser/dashboard-page", () => ({
  isDashboardPageUrl: vi.fn(() => false),
}));

vi.mock("~/lib/platform/browser/target", () => ({
  getBrowserTargetCapabilities: mocks.getBrowserTargetCapabilities,
}));

vi.mock("~/lib/domains/language/capability-cache", () => ({
  getCapabilityCacheSnapshot: mocks.getCapabilityCacheSnapshot,
}));

vi.mock("~/lib/domains/language/recipe-cache", () => ({
  getRecipeCacheSnapshot: mocks.getRecipeCacheSnapshot,
}));

vi.mock("~/lib/platform/runtime/session-state", () => ({
  listTabSessionStates: mocks.listTabSessionStates,
}));

vi.mock("~/lib/platform/runtime/mode-manager", () => ({
  resolveRuntimeMode: mocks.resolveRuntimeMode,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  getRecentLogEvents: mocks.getRecentLogEvents,
}));

vi.mock("~/lib/domains/translation/cache", () => ({
  getTranslationCacheSnapshot: mocks.getTranslationCacheSnapshot,
}));

vi.mock("~/lib/support/observability/provider-summary", () => ({
  buildProviderSummaries: mocks.buildProviderSummaries,
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getActiveTranslationProviderExecutionIds: mocks.getActiveTranslationProviderExecutionIds,
  getActiveTranslationProviderId: mocks.getActiveTranslationProviderId,
}));

vi.mock("~/lib/support/app-settings-snapshot", () => ({
  getAppSettingsSnapshot: mocks.getAppSettingsSnapshot,
}));

vi.mock("~/lib/domains/language/language-preferences", () => ({
  resolveLanguagePreference: mocks.resolveLanguagePreference,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getExtensionState: mocks.getExtensionState,
  getStoredWasmNmtRuntimeState: mocks.getStoredWasmNmtRuntimeState,
  getStoredWebLlmCachedModels: mocks.getStoredWebLlmCachedModels,
  getStoredWebLlmRuntimeState: mocks.getStoredWebLlmRuntimeState,
  storeRecentProviderSummary: mocks.storeRecentProviderSummary,
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  getMetricsSnapshot: mocks.getMetricsSnapshot,
}));

vi.mock("~/lib/support/observability/release-checklist", () => ({
  buildReleaseChecklist: mocks.buildReleaseChecklist,
  buildVerificationHighlights: mocks.buildVerificationHighlights,
}));

vi.mock("~/lib/domains/translation/route-trace", () => ({
  buildPageRouteExplanation: mocks.buildPageRouteExplanation,
}));

vi.mock("~/lib/support/observability/runtime-tab-context", () => ({
  resolveCapabilityFromActiveTab: mocks.resolveCapabilityFromActiveTab,
}));

describe("runtime summary slices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAppSettingsSnapshot.mockResolvedValue({
      defaultTargetLanguage: "fr",
      startupMode: "auto",
      maxRecentLogs: 20,
    });
    mocks.resolveCapabilityFromActiveTab.mockResolvedValue({
      capability: {
        pageLang: "en",
        supportedLanguages: [],
        confidence: 0.9,
        switchMode: "unknown",
      },
      entries: [],
      currentTabUrl: "https://example.test/docs",
      sessionState: null,
    });
    mocks.resolveLanguagePreference.mockReturnValue({
      sourceLanguage: "en",
      targetLanguage: "fr",
    });
    mocks.getExtensionState.mockResolvedValue({
      lightweightMode: false,
      recentProviderSummary: undefined,
    });
    mocks.getBrowserTargetCapabilities.mockReturnValue({
      family: "chromium",
      webllmConstraintNote: "WebLLM available.",
    });
    mocks.getPermissionStatusSummary.mockResolvedValue({
      hasStorage: true,
      hasActiveTab: true,
      hasTabs: true,
      hasScripting: true,
      hasHostAccess: true,
      missingPermissions: [],
      missingOrigins: [],
      injectable: true,
    });
    mocks.buildProviderSummaries.mockResolvedValue([
      {
        id: "native-site-switch",
        kind: "system",
        state: "ready",
      },
    ]);
    mocks.getMetricsSnapshot.mockResolvedValue({
      counters: {},
      recentProviderSelections: [],
      latestRouteTrace: undefined,
    });
    mocks.buildPageRouteExplanation.mockReturnValue({});
    mocks.buildReleaseChecklist.mockReturnValue([{ id: "one" }, { id: "two" }, { id: "three" }]);
    mocks.buildVerificationHighlights.mockReturnValue(["one", "two", "three"]);
    mocks.getRecentLogEvents.mockResolvedValue([{ id: "log-1" }, { id: "log-2" }, { id: "log-3" }]);
    mocks.listTabSessionStates.mockResolvedValue([{ tabId: 1 }, { tabId: 2 }, { tabId: 3 }]);
    mocks.getStoredWebLlmRuntimeState.mockResolvedValue(null);
  });

  it("reads only the sources needed for a picked field", async () => {
    const { pickSummary } = await import("../runtime-summary");

    const summary = await pickSummary("currentLanguagePair");

    expect(summary).toEqual({
      currentLanguagePair: {
        source: "en",
        target: "fr",
      },
    });
    expect(mocks.getAppSettingsSnapshot).toHaveBeenCalledOnce();
    expect(mocks.resolveCapabilityFromActiveTab).toHaveBeenCalledOnce();
    expect(mocks.getRecentLogEvents).not.toHaveBeenCalled();
    expect(mocks.listTabSessionStates).not.toHaveBeenCalled();
    expect(mocks.buildProviderSummaries).not.toHaveBeenCalled();
    expect(mocks.getCapabilityCacheSnapshot).not.toHaveBeenCalled();
    expect(mocks.getRecipeCacheSnapshot).not.toHaveBeenCalled();
    expect(mocks.getTranslationCacheSnapshot).not.toHaveBeenCalled();
  });

  it("limits large list fields by default caller limits", async () => {
    const { pickRuntimeSummary } = await import("../runtime-summary");

    const summary = await pickRuntimeSummary(
      ["recentLogs", "recentTabSessions", "releaseChecklist", "verificationHighlights"],
      {
        limits: {
          recentLogs: 2,
          recentTabSessions: 1,
          releaseChecklist: 2,
          verificationHighlights: 1,
        },
      },
    );

    expect(summary.recentLogs).toHaveLength(2);
    expect(summary.recentTabSessions).toHaveLength(1);
    expect(summary.releaseChecklist).toEqual([{ id: "one" }, { id: "two" }]);
    expect(summary.verificationHighlights).toEqual(["one"]);
  });
});
