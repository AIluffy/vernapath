import type { LmStudioEndpointInspection } from "~/lib/domains/ai/providers/lmstudio-models";
import { inspectLmStudioEndpoint } from "~/lib/domains/ai/providers/lmstudio-models";
import type { OllamaEndpointInspection } from "~/lib/domains/ai/providers/ollama";
import { inspectOllamaEndpoint } from "~/lib/domains/ai/providers/ollama";

const DEFAULT_LOCAL_SERVER_HEALTH_INTERVAL_MINUTES = 5;

interface CachedInspectionOptions {
  cacheTtlMs: number;
  forceRefresh?: boolean;
}

interface InspectionCacheEntry<T> {
  expiresAt: number;
  pending?: Promise<T>;
  value?: T;
}

const localServerInspectionCache = new Map<string, InspectionCacheEntry<unknown>>();

function normalizeCacheBaseUrl(baseUrl?: string): string {
  return (baseUrl ?? "").trim().replace(/\/+$/, "");
}

function createCacheKey(providerId: "ollama" | "lmstudio", baseUrl?: string): string {
  return `${providerId}:${normalizeCacheBaseUrl(baseUrl)}`;
}

async function readThroughInspectionCache<T>(
  key: string,
  options: CachedInspectionOptions,
  inspect: () => Promise<T>,
): Promise<T> {
  if (options.cacheTtlMs <= 0) {
    return inspect();
  }

  const now = Date.now();
  const cached = localServerInspectionCache.get(key) as InspectionCacheEntry<T> | undefined;
  if (!options.forceRefresh && cached && cached.expiresAt > now) {
    if (cached.value) {
      return cached.value;
    }

    if (cached.pending) {
      return cached.pending;
    }
  }

  const pending = inspect().then(
    (value) => {
      localServerInspectionCache.set(key, {
        expiresAt: Date.now() + options.cacheTtlMs,
        value,
      });
      return value;
    },
    (error: unknown) => {
      localServerInspectionCache.delete(key);
      throw error;
    },
  );

  localServerInspectionCache.set(key, {
    expiresAt: now + options.cacheTtlMs,
    pending,
  });

  return pending;
}

export function getLocalServerInspectionCacheTtlMs(
  healthCheckIntervalMinutes: number | undefined,
): number {
  const intervalMinutes =
    typeof healthCheckIntervalMinutes === "number" && Number.isFinite(healthCheckIntervalMinutes)
      ? healthCheckIntervalMinutes
      : DEFAULT_LOCAL_SERVER_HEALTH_INTERVAL_MINUTES;

  return Math.max(0, intervalMinutes) * 60_000;
}

export function clearLocalServerInspectionCache(): void {
  localServerInspectionCache.clear();
}

export async function getCachedOllamaEndpointInspection(
  baseUrl: string,
  options: CachedInspectionOptions,
): Promise<OllamaEndpointInspection> {
  return readThroughInspectionCache(createCacheKey("ollama", baseUrl), options, () =>
    inspectOllamaEndpoint(baseUrl),
  );
}

export async function getCachedLmStudioEndpointInspection(
  baseUrl: string | undefined,
  options: CachedInspectionOptions,
): Promise<LmStudioEndpointInspection> {
  return readThroughInspectionCache(createCacheKey("lmstudio", baseUrl), options, () =>
    inspectLmStudioEndpoint(baseUrl, null),
  );
}
