import type { DetectionProbeResult } from "~/lib/language/types";
import type { TranslationProviderId } from "~/lib/translation/providers/base";
import type { LatestRouteTrace } from "~/lib/translation/types";
import { getStoredMetrics, setStoredMetrics } from "~/lib/storage/state";

export interface DurationMetricSummary {
  count: number;
  totalMs: number;
  maxMs: number;
  lastMs: number;
  avgMs: number;
}

export interface ProviderSelectionEvent {
  providerId: TranslationProviderId | "native-site-switch";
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

let metricsSnapshot: MetricsSnapshot = { ...DEFAULT_METRICS_SNAPSHOT };
let metricsHydrated = false;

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

  const stored = await getStoredMetrics();
  if (stored) {
    metricsSnapshot = cloneSnapshot(stored);
  }

  metricsHydrated = true;
}

function persistMetrics(): void {
  metricsSnapshot.updatedAt = new Date().toISOString();
  void setStoredMetrics(cloneSnapshot(metricsSnapshot));
}

export function incrementMetric(metricName: string, amount = 1): void {
  metricsSnapshot.counters[metricName] = (metricsSnapshot.counters[metricName] ?? 0) + amount;
  persistMetrics();
}

export function recordDuration(metricName: string, durationMs: number): void {
  const previous = metricsSnapshot.durations[metricName] ?? {
    count: 0,
    totalMs: 0,
    maxMs: 0,
    lastMs: 0,
    avgMs: 0,
  };
  const count = previous.count + 1;
  const totalMs = previous.totalMs + durationMs;

  metricsSnapshot.durations[metricName] = {
    count,
    totalMs,
    maxMs: Math.max(previous.maxMs, durationMs),
    lastMs: durationMs,
    avgMs: totalMs / count,
  };
  persistMetrics();
}

export function recordDetectorSummary(probes: DetectionProbeResult[]): void {
  const detectorCount = probes.length;
  const totalConfidence = probes.reduce((sum, probe) => sum + probe.confidence, 0);
  metricsSnapshot.detectorConfidenceSummary = {
    detectorCount,
    avgConfidence: detectorCount > 0 ? totalConfidence / detectorCount : 0,
    maxConfidence: Math.max(0, ...probes.map((probe) => probe.confidence)),
    updatedAt: new Date().toISOString(),
  };
  incrementMetric("detector.hit.count", probes.length);
}

export function recordProviderSelection(
  providerId: TranslationProviderId | "native-site-switch",
  reason: string,
  latestRouteTrace?: LatestRouteTrace,
): void {
  metricsSnapshot.recentProviderSelections = [
    {
      providerId,
      reason,
      createdAt: new Date().toISOString(),
      latestRouteTrace: cloneLatestRouteTrace(latestRouteTrace),
    },
    ...metricsSnapshot.recentProviderSelections,
  ].slice(0, MAX_RECENT_SELECTIONS);
  incrementMetric(`provider.selection.${providerId}`, 1);
}

export function recordLatestRouteTrace(trace: LatestRouteTrace): void {
  const nextTrace = cloneLatestRouteTrace(trace);
  if (!nextTrace) {
    return;
  }

  metricsSnapshot.latestRouteTrace = nextTrace;
  metricsSnapshot.recentRouteTraces = [nextTrace, ...metricsSnapshot.recentRouteTraces]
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
  persistMetrics();
}

export async function getMetricsSnapshot(): Promise<MetricsSnapshot> {
  await hydrateMetrics();
  return cloneSnapshot(metricsSnapshot);
}

export async function resetMetrics(): Promise<void> {
  metricsSnapshot = { ...DEFAULT_METRICS_SNAPSHOT };
  metricsHydrated = true;
  await setStoredMetrics(cloneSnapshot(metricsSnapshot));
}
