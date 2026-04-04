import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/language/types";
import { getStoredCapabilityCache, setStoredCapabilityCache } from "~/lib/storage/state";
import { incrementMetric } from "~/lib/shared/metrics";

const CAPABILITY_CACHE_VERSION = 1;
const CAPABILITY_CACHE_TTL_MS = 1000 * 60 * 60 * 6;

export interface CachedSiteCapabilityEntry {
  version: number;
  host: string;
  pathnamePattern: string;
  capability: SiteLanguageCapability;
  detectorHits: string[];
  capabilitySource?: SiteLanguageCapability["capabilitySource"];
  updatedAt: number;
  expiresAt: number;
}

const capabilityCache = new Map<string, CachedSiteCapabilityEntry>();

function createPathnamePattern(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  const stableSegments = segments
    .slice(0, 2)
    .map((segment) => (/^\d+$/.test(segment) ? ":id" : segment));
  return `/${stableSegments.join("/")}`;
}

function createCapabilityCacheKey(url: string): string | null {
  try {
    const parsedUrl = new URL(url);
    return `${parsedUrl.host}${createPathnamePattern(parsedUrl.pathname)}`;
  } catch {
    return null;
  }
}

export async function removeCachedCapability(url: string): Promise<void> {
  const cacheKey = createCapabilityCacheKey(url);
  if (!cacheKey) {
    return;
  }

  capabilityCache.delete(cacheKey);
  const storedCache = pruneCapabilityEntries(await getStoredCapabilityCache());
  delete storedCache[cacheKey];
  await setStoredCapabilityCache(storedCache);
}

function isFreshCapability(entry: CachedSiteCapabilityEntry): boolean {
  return entry.version === CAPABILITY_CACHE_VERSION && entry.expiresAt > Date.now();
}

function pruneCapabilityEntries(
  entries: Record<string, CachedSiteCapabilityEntry>,
): Record<string, CachedSiteCapabilityEntry> {
  return Object.fromEntries(
    Object.entries(entries).filter(([, entry]) => isFreshCapability(entry)),
  );
}

export function getCachedCapability(url: string): SiteLanguageCapability | null {
  const cacheKey = createCapabilityCacheKey(url);
  if (!cacheKey) {
    incrementMetric("cache.capability.miss", 1);
    return null;
  }

  const entry = capabilityCache.get(cacheKey);
  if (!entry || !isFreshCapability(entry)) {
    if (entry) {
      capabilityCache.delete(cacheKey);
    }
    incrementMetric("cache.capability.miss", 1);
    return null;
  }

  incrementMetric("cache.capability.hit", 1);
  return entry.capability;
}

export async function hydrateCapabilityCache(url: string): Promise<void> {
  const cacheKey = createCapabilityCacheKey(url);
  if (!cacheKey || capabilityCache.has(cacheKey)) {
    return;
  }

  const storedCache = pruneCapabilityEntries(await getStoredCapabilityCache());
  const entry = storedCache[cacheKey];
  if (entry) {
    capabilityCache.set(cacheKey, entry);
  }

  await setStoredCapabilityCache(storedCache);
}

export async function setCachedCapability(
  url: string,
  capability: SiteLanguageCapability,
  probes: DetectionProbeResult[] = [],
): Promise<void> {
  const cacheKey = createCapabilityCacheKey(url);
  if (!cacheKey) {
    return;
  }

  const parsedUrl = new URL(url);
  const now = Date.now();
  const entry: CachedSiteCapabilityEntry = {
    version: CAPABILITY_CACHE_VERSION,
    host: parsedUrl.host,
    pathnamePattern: createPathnamePattern(parsedUrl.pathname),
    capability,
    detectorHits: probes
      .filter((probe) => probe.languages.length > 0)
      .map((probe) => probe.detector),
    capabilitySource: capability.capabilitySource,
    updatedAt: now,
    expiresAt: now + CAPABILITY_CACHE_TTL_MS,
  };

  capabilityCache.set(cacheKey, entry);

  const storedCache = pruneCapabilityEntries(await getStoredCapabilityCache());
  storedCache[cacheKey] = entry;
  await setStoredCapabilityCache(storedCache);
}

export function clearCapabilityCache(): void {
  capabilityCache.clear();
}

export async function getCapabilityCacheSnapshot(): Promise<{
  entries: number;
}> {
  const storedCache = pruneCapabilityEntries(await getStoredCapabilityCache());
  return {
    entries: Object.keys(storedCache).length,
  };
}

export async function getScopedCapabilityCacheEntryCount(url: string): Promise<number> {
  const cacheKey = createCapabilityCacheKey(url);
  if (!cacheKey) {
    return 0;
  }

  const storedCache = pruneCapabilityEntries(await getStoredCapabilityCache());
  return storedCache[cacheKey] ? 1 : 0;
}
