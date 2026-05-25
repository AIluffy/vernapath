const BERGAMOT_CACHE_NAMESPACE = "translate:bergamot-models:v1";
const inMemoryModelCache = new Map<string, ArrayBuffer>();

async function getCacheStorage(): Promise<Cache | null> {
  if (typeof caches === "undefined") {
    return null;
  }

  return caches.open(BERGAMOT_CACHE_NAMESPACE);
}

export async function readCachedBuffer(url: string): Promise<ArrayBuffer | null> {
  const cache = await getCacheStorage();
  if (cache) {
    const cached = await cache.match(url);
    if (cached) {
      return cached.arrayBuffer();
    }
  }

  return inMemoryModelCache.get(url) ?? null;
}

export async function writeCachedBuffer(url: string, buffer: ArrayBuffer): Promise<void> {
  const cache = await getCacheStorage();
  if (cache) {
    await cache.put(url, new Response(buffer.slice(0)));
    return;
  }

  inMemoryModelCache.set(url, buffer);
}

export async function deleteCachedBuffer(url: string): Promise<void> {
  const cache = await getCacheStorage();
  if (cache) {
    await cache.delete(url);
  }

  inMemoryModelCache.delete(url);
}

export async function clearCachedBuffers(): Promise<void> {
  const cache = await getCacheStorage();
  if (cache) {
    const requests = await cache.keys();
    await Promise.all(requests.map((request) => cache.delete(request)));
  }

  inMemoryModelCache.clear();
}
