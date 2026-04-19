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
});
