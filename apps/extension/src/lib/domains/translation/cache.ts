import { createRecipePathPattern } from "~/lib/domains/language/recipe-cache";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { incrementMetric } from "~/lib/support/shared/metrics";
import { getStoredTranslationCache, setStoredTranslationCache } from "~/lib/platform/storage/state";

export interface CachedTranslationResultEntry {
  key: string;
  scope: string;
  sourceTextHash: string;
  targetLanguage: string;
  providerId: string;
  providerVariant: string;
  translatedText: string;
  createdAt: string;
  expiresAt: number;
}

export interface TranslationCacheLookupResult {
  hit: boolean;
  entry: CachedTranslationResultEntry | null;
}

export interface TranslationCacheLookupInput {
  url: string;
  text: string;
  targetLanguage: string;
  providerId: string;
  providerVariant: string;
}

export interface TranslationCacheWriteInput {
  url: string;
  text: string;
  targetLanguage: string;
  providerId: string;
  providerVariant: string;
  translatedText: string;
}

const TRANSLATION_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 3;
const translationCache = new Map<string, CachedTranslationResultEntry>();
let translationCacheHydrated = false;
const sourceTextEncoder = new TextEncoder();

function createScope(url: string): string {
  try {
    const parsedUrl = new URL(url);
    return `${parsedUrl.origin}${createRecipePathPattern(parsedUrl.pathname)}`;
  } catch (error: unknown) {
    reportSuppressedError("translation-cache", "Failed to create translation cache scope.", error, {
      url,
    });
    return url;
  }
}

export function createTranslationCacheScope(url: string): string {
  return createScope(url);
}

function encodeDigestHex(digest: ArrayBuffer): string {
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashSourceText(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", sourceTextEncoder.encode(text));
  return encodeDigestHex(digest);
}

function createTranslationCacheKeyFromParts(
  scope: string,
  sourceTextHash: string,
  targetLanguage: string,
  providerId: string,
  providerVariant: string,
): string {
  return [scope, sourceTextHash, targetLanguage, providerId, providerVariant].join("::");
}

async function createTranslationCacheKey(
  url: string,
  text: string,
  targetLanguage: string,
  providerId: string,
  providerVariant: string,
): Promise<string> {
  return createTranslationCacheKeyFromParts(
    createScope(url),
    await hashSourceText(text),
    targetLanguage,
    providerId,
    providerVariant,
  );
}

function isFreshEntry(entry: CachedTranslationResultEntry): boolean {
  return entry.expiresAt > Date.now();
}

async function hydrateTranslationCache(): Promise<void> {
  if (translationCacheHydrated) {
    return;
  }

  const stored = await getStoredTranslationCache();
  const freshEntries: CachedTranslationResultEntry[] = [];
  let removedStaleEntry = false;
  for (const entry of Object.values(stored)) {
    if (isFreshEntry(entry)) {
      freshEntries.push(entry);
      continue;
    }

    removedStaleEntry = true;
  }

  translationCache.clear();
  for (const entry of freshEntries) {
    translationCache.set(entry.key, entry);
  }
  translationCacheHydrated = true;

  if (removedStaleEntry) {
    await setStoredTranslationCache(
      Object.fromEntries(freshEntries.map((entry) => [entry.key, entry])),
    );
  }
}

async function persistTranslationCache(maxEntries = 200): Promise<void> {
  const sortedEntries = Array.from(translationCache.values())
    .filter(isFreshEntry)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, maxEntries);

  translationCache.clear();
  for (const entry of sortedEntries) {
    translationCache.set(entry.key, entry);
  }

  await setStoredTranslationCache(
    Object.fromEntries(sortedEntries.map((entry) => [entry.key, entry])),
  );
}

async function createCachedTranslationResultEntry(
  input: TranslationCacheWriteInput,
  createdAt: string,
  expiresAt: number,
): Promise<CachedTranslationResultEntry> {
  const scope = createScope(input.url);
  const sourceTextHash = await hashSourceText(input.text);

  return {
    key: createTranslationCacheKeyFromParts(
      scope,
      sourceTextHash,
      input.targetLanguage,
      input.providerId,
      input.providerVariant,
    ),
    scope,
    sourceTextHash,
    targetLanguage: input.targetLanguage,
    providerId: input.providerId,
    providerVariant: input.providerVariant,
    translatedText: input.translatedText,
    createdAt,
    expiresAt,
  };
}

export async function getCachedTranslationResult(
  url: string,
  text: string,
  targetLanguage: string,
  providerId: string,
  providerVariant: string,
): Promise<TranslationCacheLookupResult> {
  const [result] = await getCachedTranslationResults([
    {
      url,
      text,
      targetLanguage,
      providerId,
      providerVariant,
    },
  ]);

  return result ?? { hit: false, entry: null };
}

export async function getCachedTranslationResults(
  inputs: readonly TranslationCacheLookupInput[],
): Promise<TranslationCacheLookupResult[]> {
  await hydrateTranslationCache();

  let removedStaleEntry = false;
  const results = await Promise.all(
    inputs.map(async (input) => {
      const key = await createTranslationCacheKey(
        input.url,
        input.text,
        input.targetLanguage,
        input.providerId,
        input.providerVariant,
      );
      const entry = translationCache.get(key);

      if (!entry) {
        incrementMetric("cache.translation.miss", 1);
        return {
          hit: false,
          entry: null,
        };
      }

      if (!isFreshEntry(entry)) {
        translationCache.delete(key);
        removedStaleEntry = true;
        incrementMetric("cache.translation.miss", 1);
        return {
          hit: false,
          entry: null,
        };
      }

      incrementMetric("cache.translation.hit", 1);
      return {
        hit: true,
        entry,
      };
    }),
  );

  if (removedStaleEntry) {
    await persistTranslationCache();
  }

  return results;
}

export async function setCachedTranslationResult(
  url: string,
  text: string,
  targetLanguage: string,
  providerId: string,
  providerVariant: string,
  translatedText: string,
  maxEntries = 200,
): Promise<CachedTranslationResultEntry> {
  const [entry] = await setCachedTranslationResults(
    [
      {
        url,
        text,
        targetLanguage,
        providerId,
        providerVariant,
        translatedText,
      },
    ],
    maxEntries,
  );

  return entry!;
}

export async function setCachedTranslationResults(
  inputs: readonly TranslationCacheWriteInput[],
  maxEntries = 200,
): Promise<CachedTranslationResultEntry[]> {
  await hydrateTranslationCache();
  if (inputs.length === 0) {
    return [];
  }

  const createdAt = new Date().toISOString();
  const expiresAt = Date.now() + TRANSLATION_CACHE_TTL_MS;
  const entries = await Promise.all(
    inputs.map((input) => createCachedTranslationResultEntry(input, createdAt, expiresAt)),
  );

  for (const entry of entries) {
    translationCache.set(entry.key, entry);
  }

  await persistTranslationCache(maxEntries);
  return entries;
}

export async function getTranslationCacheSnapshot(): Promise<{
  entries: number;
}> {
  await hydrateTranslationCache();
  return {
    entries: Array.from(translationCache.values()).filter(isFreshEntry).length,
  };
}

export async function getTranslationCacheScopeEntryCount(url: string): Promise<number> {
  await hydrateTranslationCache();
  const scope = createScope(url);

  return Array.from(translationCache.values()).filter(
    (entry) => isFreshEntry(entry) && entry.scope === scope,
  ).length;
}

export async function clearTranslationCache(): Promise<void> {
  translationCache.clear();
  translationCacheHydrated = true;
  await setStoredTranslationCache({});
}

export async function clearTranslationCacheScope(url: string): Promise<void> {
  await hydrateTranslationCache();

  const scope = createScope(url);
  for (const [key, entry] of translationCache.entries()) {
    if (entry.scope === scope) {
      translationCache.delete(key);
    }
  }

  await persistTranslationCache();
}
