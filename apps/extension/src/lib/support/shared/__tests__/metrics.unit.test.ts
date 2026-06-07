import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getStoredMetrics: vi.fn(),
  setStoredMetrics: vi.fn(),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredMetrics: mocks.getStoredMetrics,
  setStoredMetrics: mocks.setStoredMetrics,
}));

describe("metrics persistence", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.setStoredMetrics.mockResolvedValue(undefined);
  });

  it("hydrates the stored snapshot before persisting the first mutation", async () => {
    mocks.getStoredMetrics.mockResolvedValue({
      counters: {
        "cache.translation.hit": 2,
      },
      durations: {},
      recentProviderSelections: [],
      recentRouteTraces: [],
      updatedAt: "2026-04-18T00:00:00.000Z",
    });

    const { getMetricsSnapshot, incrementMetric } = await import("../metrics");

    incrementMetric("cache.translation.miss", 1);

    const snapshot = await getMetricsSnapshot();

    expect(snapshot.counters).toEqual({
      "cache.translation.hit": 2,
      "cache.translation.miss": 1,
    });
    expect(mocks.setStoredMetrics).toHaveBeenCalledWith(
      expect.objectContaining({
        counters: {
          "cache.translation.hit": 2,
          "cache.translation.miss": 1,
        },
      }),
    );
  });

  it("serializes overlapping mutations without dropping earlier writes", async () => {
    mocks.getStoredMetrics.mockResolvedValue(null);

    const { getMetricsSnapshot, incrementMetric, recordDuration } = await import("../metrics");

    incrementMetric("provider.selection.gateway", 1);
    incrementMetric("provider.selection.gateway", 2);
    recordDuration("translation.fallback.duration", 42);

    const snapshot = await getMetricsSnapshot();

    expect(snapshot.counters["provider.selection.gateway"]).toBe(3);
    expect(snapshot.durations["translation.fallback.duration"]).toEqual(
      expect.objectContaining({
        count: 1,
        totalMs: 42,
        maxMs: 42,
        lastMs: 42,
        avgMs: 42,
      }),
    );
    expect(mocks.setStoredMetrics).toHaveBeenCalledTimes(3);
  });

  it("keeps translation performance history bounded per site and globally", async () => {
    mocks.getStoredMetrics.mockResolvedValue(null);

    const { getMetricsSnapshot, recordTranslationPerformanceSample } = await import("../metrics");

    for (let index = 0; index < 210; index += 1) {
      recordTranslationPerformanceSample({
        siteHost: `site-${index}.example.com`,
        startedAt: `2026-05-24T00:${String(index % 60).padStart(2, "0")}:00.000Z`,
        completedAt: `2026-05-24T00:${String(index % 60).padStart(2, "0")}:01.000Z`,
        status: "success",
        targetLanguage: "fr",
        providerId: "ollama",
        translatedNodes: 1,
        requestedTextCount: 1,
        uniqueTextCount: 1,
        providerTextCount: 1,
        batchCount: 1,
        providerCallCount: 1,
        cacheHits: 0,
        cacheMisses: 1,
        totalDurationMs: 50,
        routePlanningDurationMs: 3,
        domTranslationDurationMs: 30,
        providerDurationMs: 20,
        cacheLookupDurationMs: 1,
        cacheWriteDurationMs: 1,
      });
    }

    for (let index = 0; index < 25; index += 1) {
      recordTranslationPerformanceSample({
        siteHost: "docs.example.com",
        startedAt: `2026-05-24T01:${String(index).padStart(2, "0")}:00.000Z`,
        completedAt: `2026-05-24T01:${String(index).padStart(2, "0")}:01.000Z`,
        status: "success",
        targetLanguage: "fr",
        providerId: "ollama",
        providerVariant: "http-api",
        transport: "http-api",
        executionHost: "background",
        executionMode: "provider-batch",
        translatedNodes: 2,
        requestedTextCount: 3,
        uniqueTextCount: 2,
        providerTextCount: 2,
        batchCount: 1,
        providerCallCount: 1,
        cacheHits: 1,
        cacheMisses: 2,
        totalDurationMs: 100 + index,
        routePlanningDurationMs: 4,
        domTranslationDurationMs: 80,
        providerDurationMs: 60,
        cacheLookupDurationMs: 5,
        cacheWriteDurationMs: 3,
      });
    }

    const snapshot = await getMetricsSnapshot();
    const recent = snapshot.translationPerformance?.recent ?? [];

    expect(recent).toHaveLength(200);
    expect(recent.filter((sample) => sample.siteHost === "docs.example.com")).toHaveLength(20);
    expect(recent[0]).toEqual(
      expect.objectContaining({
        siteHost: "docs.example.com",
        status: "success",
      }),
    );
  });

  it("clones translation performance samples when reading snapshots", async () => {
    mocks.getStoredMetrics.mockResolvedValue({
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
            translatedNodes: 2,
            requestedTextCount: 2,
            uniqueTextCount: 2,
            providerTextCount: 1,
            batchCount: 1,
            providerCallCount: 1,
            cacheHits: 1,
            cacheMisses: 1,
            totalDurationMs: 90,
            routePlanningDurationMs: 4,
            domTranslationDurationMs: 70,
            providerDurationMs: 50,
            cacheLookupDurationMs: 5,
            cacheWriteDurationMs: 3,
          },
        ],
      },
      updatedAt: "2026-04-18T00:00:00.000Z",
    });

    const { getMetricsSnapshot } = await import("../metrics");

    const firstSnapshot = await getMetricsSnapshot();
    firstSnapshot.translationPerformance!.recent[0]!.totalDurationMs = 1;

    const secondSnapshot = await getMetricsSnapshot();

    expect(secondSnapshot.translationPerformance?.recent[0]?.totalDurationMs).toBe(90);
  });

  it("builds a current-site translation performance summary without exposing full URLs", async () => {
    mocks.getStoredMetrics.mockResolvedValue(null);

    const {
      buildTranslationPerformanceDashboardSummary,
      getMetricsSnapshot,
      recordTranslationPerformanceSample,
    } = await import("../metrics");

    recordTranslationPerformanceSample({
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
    });
    recordTranslationPerformanceSample({
      siteHost: "docs.example.com",
      startedAt: "2026-05-24T00:01:00.000Z",
      completedAt: "2026-05-24T00:01:01.000Z",
      status: "failed",
      targetLanguage: "de",
      providerId: "webllm",
      translatedNodes: 0,
      requestedTextCount: 2,
      uniqueTextCount: 2,
      providerTextCount: 2,
      batchCount: 1,
      providerCallCount: 1,
      cacheHits: 0,
      cacheMisses: 2,
      totalDurationMs: 80,
      routePlanningDurationMs: 5,
      domTranslationDurationMs: 60,
      providerDurationMs: 40,
      cacheLookupDurationMs: 3,
      cacheWriteDurationMs: 0,
      failureReason: "Provider failed.",
    });

    const summary = buildTranslationPerformanceDashboardSummary(
      await getMetricsSnapshot(),
      "https://docs.example.com/private/path?token=secret",
    );

    expect(summary.scope).toBe("current-site");
    expect(summary.siteHost).toBe("docs.example.com");
    expect(summary.totalSamples).toBe(2);
    expect(summary.cacheHitRate).toBeCloseTo(0.2);
    expect(summary.successRate).toBeCloseTo(0.5);
    expect(summary.averageProviderDurationMs).toBe(50);
    expect(summary.recent[0]).toEqual(
      expect.objectContaining({
        siteHost: "docs.example.com",
        status: "failed",
        totalDurationMs: 80,
      }),
    );
    expect(JSON.stringify(summary)).not.toContain("token=secret");
    expect(JSON.stringify(summary)).not.toContain("/private/path");
  });
});
