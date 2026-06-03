import { reportSuppressedErrorOnce } from "~/lib/support/shared/errors";

const inMemoryJsonCache = new Map<string, unknown>();

async function getCacheStorage(namespace: string): Promise<Cache | null> {
  if (typeof caches === "undefined") {
    return null;
  }

  try {
    return await caches.open(namespace);
  } catch (error: unknown) {
    reportSuppressedErrorOnce("json-resource-cache", "Failed to open Cache API storage.", error, {
      namespace,
    });
    return null;
  }
}

function getMemoryCacheKey(namespace: string, key: string): string {
  return `${namespace}:${key}`;
}

export async function readCachedJson<T>(namespace: string, key: string): Promise<T | null> {
  const cache = await getCacheStorage(namespace);
  if (cache) {
    try {
      const cached = await cache.match(key);
      if (cached) {
        return (await cached.json()) as T;
      }
    } catch (error: unknown) {
      reportSuppressedErrorOnce("json-resource-cache", "Failed to read cached JSON.", error, {
        namespace,
        key,
      });
    }
  }

  return (inMemoryJsonCache.get(getMemoryCacheKey(namespace, key)) as T | undefined) ?? null;
}

export async function writeCachedJson(
  namespace: string,
  key: string,
  value: unknown,
): Promise<void> {
  inMemoryJsonCache.set(getMemoryCacheKey(namespace, key), value);

  const cache = await getCacheStorage(namespace);
  if (!cache) {
    return;
  }

  try {
    await cache.put(
      key,
      new Response(JSON.stringify(value), {
        headers: {
          "content-type": "application/json",
        },
      }),
    );
  } catch (error: unknown) {
    reportSuppressedErrorOnce("json-resource-cache", "Failed to write cached JSON.", error, {
      namespace,
      key,
    });
  }
}
