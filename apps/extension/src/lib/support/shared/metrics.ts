import type { DetectionProbeResult } from "~/lib/domains/language/types";
import type {
  TranslationProviderId,
  TranslationTransport,
} from "~/lib/domains/translation/providers/base";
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

export interface TranslationPerformanceSample {
  siteHost: string;
  startedAt: string;
  completedAt: string;
  status: "success" | "failed";
  sourceLanguage?: string;
  targetLanguage: string;
  providerId: TranslationProviderId;
  providerVariant?: string;
  transport?: TranslationTransport;
  executionHost?: "content" | "background" | "offscreen";
  executionMode?: "single" | "provider-batch";
  translatedNodes: number;
  requestedTextCount: number;
  uniqueTextCount: number;
  providerTextCount: number;
  batchCount: number;
  providerCallCount: number;
  cacheHits: number;
  cacheMisses: number;
  totalDurationMs: number;
  routePlanningDurationMs: number;
  domTranslationDurationMs: number;
  providerDurationMs: number;
  cacheLookupDurationMs: number;
  cacheWriteDurationMs: number;
  failureReason?: string;
}

export interface TranslationPerformanceMetrics {
  recent: TranslationPerformanceSample[];
}

export interface TranslationPerformanceDashboardSummary {
  scope: "current-site" | "recent";
  siteHost?: string;
  hasSamples: boolean;
  latest?: TranslationPerformanceSample;
  recent: TranslationPerformanceSample[];
  totalSamples: number;
  averageProviderDurationMs: number;
  averageTotalDurationMs: number;
  cacheHitRate: number;
  successRate: number;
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
  translationPerformance: TranslationPerformanceMetrics;
  updatedAt: string;
}

const DEFAULT_METRICS_SNAPSHOT: MetricsSnapshot = {
  counters: {},
  durations: {},
  recentProviderSelections: [],
  recentRouteTraces: [],
  translationPerformance: {
    recent: [],
  },
  updatedAt: new Date(0).toISOString(),
};

const MAX_RECENT_SELECTIONS = 20;
const MAX_RECENT_ROUTE_TRACES = 10;
const MAX_TRANSLATION_PERFORMANCE_PER_SITE = 20;
const MAX_TRANSLATION_PERFORMANCE_GLOBAL = 200;

function cloneLatestRouteTrace(trace: LatestRouteTrace | undefined): LatestRouteTrace | undefined {
  if (!trace) {
    return undefined;
  }

  return {
    ...trace,
    attempts: trace.attempts.map((attempt) => ({ ...attempt })),
  };
}

function cloneTranslationPerformanceSample(
  sample: TranslationPerformanceSample,
): TranslationPerformanceSample {
  return { ...sample };
}

function cloneTranslationPerformanceMetrics(
  metrics: TranslationPerformanceMetrics | undefined,
): TranslationPerformanceMetrics {
  return {
    recent: (metrics?.recent ?? []).map(cloneTranslationPerformanceSample),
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
    translationPerformance: cloneTranslationPerformanceMetrics(snapshot.translationPerformance),
    updatedAt: snapshot.updatedAt,
  };
}

function normalizeSiteHost(siteHost: string): string {
  return siteHost.trim().toLowerCase();
}

function resolveSiteHost(activeUrl: string | undefined): string | undefined {
  if (!activeUrl) {
    return undefined;
  }

  try {
    return normalizeSiteHost(new URL(activeUrl).host);
  } catch {
    return undefined;
  }
}

function normalizeMetricNumber(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function normalizeTranslationPerformanceSample(
  sample: TranslationPerformanceSample,
): TranslationPerformanceSample | null {
  const siteHost = normalizeSiteHost(sample.siteHost);
  if (!siteHost) {
    return null;
  }

  return {
    ...sample,
    siteHost,
    translatedNodes: normalizeMetricNumber(sample.translatedNodes),
    requestedTextCount: normalizeMetricNumber(sample.requestedTextCount),
    uniqueTextCount: normalizeMetricNumber(sample.uniqueTextCount),
    providerTextCount: normalizeMetricNumber(sample.providerTextCount),
    batchCount: normalizeMetricNumber(sample.batchCount),
    providerCallCount: normalizeMetricNumber(sample.providerCallCount),
    cacheHits: normalizeMetricNumber(sample.cacheHits),
    cacheMisses: normalizeMetricNumber(sample.cacheMisses),
    totalDurationMs: normalizeMetricNumber(sample.totalDurationMs),
    routePlanningDurationMs: normalizeMetricNumber(sample.routePlanningDurationMs),
    domTranslationDurationMs: normalizeMetricNumber(sample.domTranslationDurationMs),
    providerDurationMs: normalizeMetricNumber(sample.providerDurationMs),
    cacheLookupDurationMs: normalizeMetricNumber(sample.cacheLookupDurationMs),
    cacheWriteDurationMs: normalizeMetricNumber(sample.cacheWriteDurationMs),
  };
}

function trimTranslationPerformanceSamples(
  samples: TranslationPerformanceSample[],
): TranslationPerformanceSample[] {
  const siteCounts = new Map<string, number>();
  const trimmed: TranslationPerformanceSample[] = [];

  for (const sample of samples) {
    const siteCount = siteCounts.get(sample.siteHost) ?? 0;
    if (siteCount >= MAX_TRANSLATION_PERFORMANCE_PER_SITE) {
      continue;
    }

    siteCounts.set(sample.siteHost, siteCount + 1);
    trimmed.push(sample);

    if (trimmed.length >= MAX_TRANSLATION_PERFORMANCE_GLOBAL) {
      break;
    }
  }

  return trimmed;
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

export function recordTranslationPerformanceSample(sample: TranslationPerformanceSample): void {
  const normalizedSample = normalizeTranslationPerformanceSample(sample);
  if (!normalizedSample) {
    return;
  }

  void enqueueMetricsMutation((snapshot) => {
    snapshot.translationPerformance = {
      recent: trimTranslationPerformanceSamples([
        normalizedSample,
        ...(snapshot.translationPerformance?.recent ?? []).map(cloneTranslationPerformanceSample),
      ]),
    };
  });
}

function divideOrZero(numerator: number, denominator: number): number {
  return denominator > 0 ? numerator / denominator : 0;
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function buildTranslationPerformanceDashboardSummary(
  metrics: MetricsSnapshot,
  activeUrl?: string,
): TranslationPerformanceDashboardSummary {
  const recentSamples = metrics.translationPerformance?.recent ?? [];
  const activeHost = resolveSiteHost(activeUrl);
  const currentSiteSamples = activeHost
    ? recentSamples.filter((sample) => sample.siteHost === activeHost)
    : [];
  const selectedSamples = currentSiteSamples.length > 0 ? currentSiteSamples : recentSamples;
  const cacheHits = selectedSamples.reduce((sum, sample) => sum + sample.cacheHits, 0);
  const cacheMisses = selectedSamples.reduce((sum, sample) => sum + sample.cacheMisses, 0);
  const providerSamples = selectedSamples.filter((sample) => sample.providerCallCount > 0);

  return {
    scope: currentSiteSamples.length > 0 ? "current-site" : "recent",
    siteHost: currentSiteSamples.length > 0 ? activeHost : selectedSamples[0]?.siteHost,
    hasSamples: selectedSamples.length > 0,
    latest: selectedSamples[0] ? cloneTranslationPerformanceSample(selectedSamples[0]) : undefined,
    recent: selectedSamples.slice(0, 5).map(cloneTranslationPerformanceSample),
    totalSamples: selectedSamples.length,
    averageProviderDurationMs: average(providerSamples.map((sample) => sample.providerDurationMs)),
    averageTotalDurationMs: average(selectedSamples.map((sample) => sample.totalDurationMs)),
    cacheHitRate: divideOrZero(cacheHits, cacheHits + cacheMisses),
    successRate: divideOrZero(
      selectedSamples.filter((sample) => sample.status === "success").length,
      selectedSamples.length,
    ),
  };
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
