import type { DetectionProbeResult } from "~/lib/domains/language/types";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import type { LatestRouteTrace } from "~/lib/domains/translation/types";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { getStoredMetrics, setStoredMetrics } from "~/lib/platform/storage/state";

export interface DurationMetricSummary {
  count: number;
  totalMs: number;
  maxMs: number;
  lastMs: number;
  avgMs: number;
}

export interface ProviderSelectionEvent {
  providerId: TranslationProviderId;
  reason: string;
  createdAt: string;
  latestRouteTrace?: LatestRouteTrace;
}

export interface MetricsSnapshot {
  counters: Record<string, number>;
  durations: Record<string, DurationMetricSummary>;
  detectorConfidenceSummary?: {
    detectorCount: number;
    avgConfidence: number;
    maxConfidence: number;
    updatedAt: string;
  };
  recentProviderSelections: ProviderSelectionEvent[];
  latestRouteTrace?: LatestRouteTrace;
  recentRouteTraces: LatestRouteTrace[];
  updatedAt: string;
}

const DEFAULT_METRICS_SNAPSHOT: MetricsSnapshot = {
  counters: {},
  durations: {},
  recentProviderSelections: [],
  recentRouteTraces: [],
  updatedAt: new Date(0).toISOString(),
};

const MAX_RECENT_SELECTIONS = 20;
const MAX_RECENT_ROUTE_TRACES = 10;

function cloneLatestRouteTrace(trace: LatestRouteTrace | undefined): LatestRouteTrace | undefined {
  if (!trace) {
    return undefined;
  }

  return {
    ...trace,
    attempts: trace.attempts.map((attempt) => ({ ...attempt })),
  };
}

let metricsSnapshot: MetricsSnapshot = cloneSnapshot(DEFAULT_METRICS_SNAPSHOT);
let metricsHydrated = false;
let metricsHydrationPromise: Promise<void> | null = null;
let metricsMutationQueue: Promise<void> = Promise.resolve();

function cloneSnapshot(snapshot: MetricsSnapshot): MetricsSnapshot {
  return {
    counters: { ...snapshot.counters },
    durations: { ...snapshot.durations },
    detectorConfidenceSummary: snapshot.detectorConfidenceSummary
      ? { ...snapshot.detectorConfidenceSummary }
      : undefined,
    recentProviderSelections: snapshot.recentProviderSelections.map((selection) => ({
      ...selection,
      latestRouteTrace: cloneLatestRouteTrace(selection.latestRouteTrace),
    })),
    latestRouteTrace: cloneLatestRouteTrace(snapshot.latestRouteTrace),
    recentRouteTraces: snapshot.recentRouteTraces.map((trace) => cloneLatestRouteTrace(trace)!),
    updatedAt: snapshot.updatedAt,
  };
}

async function hydrateMetrics(): Promise<void> {
  if (metricsHydrated) {
    return;
  }

  if (!metricsHydrationPromise) {
    metricsHydrationPromise = (async () => {
      const stored = await getStoredMetrics();
      if (stored) {
        metricsSnapshot = cloneSnapshot(stored);
      }

      metricsHydrated = true;
    })().finally(() => {
      metricsHydrationPromise = null;
    });
  }

  await metricsHydrationPromise;
}

async function persistMetrics(): Promise<void> {
  metricsSnapshot.updatedAt = new Date().toISOString();
  await setStoredMetrics(cloneSnapshot(metricsSnapshot));
}

function enqueueMetricsMutation(mutator: (snapshot: MetricsSnapshot) => void): Promise<void> {
  const nextMutation = metricsMutationQueue
    .catch((error: unknown) => {
      reportSuppressedError("metrics", "Previous metrics mutation failed before enqueue.", error);
    })
    .then(async () => {
      await hydrateMetrics();
      mutator(metricsSnapshot);
      await persistMetrics();
    });

  metricsMutationQueue = nextMutation.catch((error: unknown) => {
    console.error("[metrics] Failed to persist metrics snapshot", error);
  });

  return nextMutation;
}

export function incrementMetric(metricName: string, amount = 1): void {
  void enqueueMetricsMutation((snapshot) => {
    snapshot.counters[metricName] = (snapshot.counters[metricName] ?? 0) + amount;
  });
}

export function recordDuration(metricName: string, durationMs: number): void {
  void enqueueMetricsMutation((snapshot) => {
    const previous = snapshot.durations[metricName] ?? {
      count: 0,
      totalMs: 0,
      maxMs: 0,
      lastMs: 0,
      avgMs: 0,
    };
    const count = previous.count + 1;
    const totalMs = previous.totalMs + durationMs;

    snapshot.durations[metricName] = {
      count,
      totalMs,
      maxMs: Math.max(previous.maxMs, durationMs),
      lastMs: durationMs,
      avgMs: totalMs / count,
    };
  });
}

export function recordDetectorSummary(probes: DetectionProbeResult[]): void {
  void enqueueMetricsMutation((snapshot) => {
    const detectorCount = probes.length;
    const totalConfidence = probes.reduce((sum, probe) => sum + probe.confidence, 0);

    snapshot.detectorConfidenceSummary = {
      detectorCount,
      avgConfidence: detectorCount > 0 ? totalConfidence / detectorCount : 0,
      maxConfidence: Math.max(0, ...probes.map((probe) => probe.confidence)),
      updatedAt: new Date().toISOString(),
    };
    snapshot.counters["detector.hit.count"] =
      (snapshot.counters["detector.hit.count"] ?? 0) + probes.length;
  });
}

export function recordProviderSelection(
  providerId: TranslationProviderId,
  reason: string,
  latestRouteTrace?: LatestRouteTrace,
): void {
  void enqueueMetricsMutation((snapshot) => {
    snapshot.recentProviderSelections = [
      {
        providerId,
        reason,
        createdAt: new Date().toISOString(),
        latestRouteTrace: cloneLatestRouteTrace(latestRouteTrace),
      },
      ...snapshot.recentProviderSelections,
    ].slice(0, MAX_RECENT_SELECTIONS);
    snapshot.counters[`provider.selection.${providerId}`] =
      (snapshot.counters[`provider.selection.${providerId}`] ?? 0) + 1;
  });
}

export function recordLatestRouteTrace(trace: LatestRouteTrace): void {
  void enqueueMetricsMutation((snapshot) => {
    const nextTrace = cloneLatestRouteTrace(trace);
    if (!nextTrace) {
      return;
    }

    snapshot.latestRouteTrace = nextTrace;
    snapshot.recentRouteTraces = [nextTrace, ...snapshot.recentRouteTraces]
      .filter(
        (candidate, index, collection) =>
          collection.findIndex(
            (entry) =>
              entry.updatedAt === candidate.updatedAt &&
              entry.selectedProvider === candidate.selectedProvider &&
              entry.outcome === candidate.outcome,
          ) === index,
      )
      .slice(0, MAX_RECENT_ROUTE_TRACES);
  });
}

export async function getMetricsSnapshot(): Promise<MetricsSnapshot> {
  await hydrateMetrics();
  await metricsMutationQueue;
  return cloneSnapshot(metricsSnapshot);
}

export async function resetMetrics(): Promise<void> {
  await enqueueMetricsMutation(() => {
    metricsSnapshot = cloneSnapshot(DEFAULT_METRICS_SNAPSHOT);
    metricsHydrated = true;
  });
}
