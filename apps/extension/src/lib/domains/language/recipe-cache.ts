import type {
  DetectionProbeResult,
  DomLanguageMenuMetadata,
  LanguageOption,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import type {
  RecipeCacheOptions,
  RecipeCapabilityHydrationResult,
  SiteLanguageRecipe,
  SiteRecipeSource,
} from "~/lib/domains/language/recipe-types";
import { clamp, uniqueBy } from "~/utils";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { getLocaleLabel } from "~/lib/domains/language/normalization/locale-matcher";
import { incrementMetric } from "~/lib/support/shared/metrics";
import {
  clearRecipeCacheViaProxy,
  removeRecipeCacheViaProxy,
  upsertRecipeCacheViaProxy,
} from "~/lib/platform/storage/local";
import { getStoredRecipeCache, setStoredRecipeCache } from "~/lib/platform/storage/state";

const RECIPE_CACHE_VERSION = 3;
const DEFAULT_RECIPE_TTL_HOURS = 24 * 7;
const DEFAULT_MIN_RECIPE_CONFIDENCE = 0.78;
const VERIFIED_RECIPE_MIN_CONFIDENCE = 0.86;

const recipeCache = new Map<string, SiteLanguageRecipe>();

function shouldProxySharedStateMutation(): boolean {
  const browserApi = (globalThis as typeof globalThis & { browser?: typeof browser }).browser;
  return (
    typeof document !== "undefined" &&
    (Boolean(browserApi?.runtime?.sendMessage) ||
      Boolean(
        (globalThis as typeof globalThis & { chrome?: { runtime?: { sendMessage?: unknown } } })
          .chrome?.runtime?.sendMessage,
      ))
  );
}

export function createRecipePathPattern(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  const stableSegments = segments
    .slice(0, 2)
    .map((segment) => (/^\d+$/.test(segment) ? ":id" : segment));
  return `/${stableSegments.join("/")}`;
}

export function createRecipeCacheKey(url: string): string | null {
  try {
    const parsedUrl = new URL(url);
    return `${parsedUrl.host}${createRecipePathPattern(parsedUrl.pathname)}`;
  } catch (error: unknown) {
    reportSuppressedError("recipe-cache", "Failed to create recipe cache key.", error, { url });
    return null;
  }
}

function resolveRecipeTtlMs(ttlHours?: number): number {
  return (ttlHours ?? DEFAULT_RECIPE_TTL_HOURS) * 60 * 60 * 1000;
}

function isFreshRecipe(entry: SiteLanguageRecipe): boolean {
  return entry.version === RECIPE_CACHE_VERSION && entry.expiresAt > Date.now();
}

function pruneRecipeEntries(
  entries: Record<string, SiteLanguageRecipe>,
): Record<string, SiteLanguageRecipe> {
  return Object.fromEntries(Object.entries(entries).filter(([, entry]) => isFreshRecipe(entry)));
}

function getDomMetadata(probes: DetectionProbeResult[]): DomLanguageMenuMetadata | undefined {
  return probes.find((probe) => probe.detector === "dom-language-menu")?.metadata as
    | DomLanguageMenuMetadata
    | undefined;
}

function buildLocaleMap(
  capability: SiteLanguageCapability,
  metadata?: DomLanguageMenuMetadata,
): Record<string, string> {
  const baseEntries = capability.supportedLanguages.map(
    (language) => [language.code, language.code] as const,
  );
  const metadataEntries = Object.entries(metadata?.languageElementMap ?? {}).map(
    ([locale]) => [locale, locale] as const,
  );

  return Object.fromEntries([...baseEntries, ...metadataEntries]);
}

function pickStableRecipeHints(
  capability: SiteLanguageCapability,
  metadata?: DomLanguageMenuMetadata,
  existingRecipe?: SiteLanguageRecipe,
): Pick<
  SiteLanguageRecipe,
  | "triggerSelectorHint"
  | "itemSelectorHint"
  | "containerSelectorHint"
  | "activeItemHint"
  | "localeMap"
  | "languageElementMap"
> {
  const stableLocaleMap = {
    ...existingRecipe?.localeMap,
    ...buildLocaleMap(capability, metadata),
  };
  const stableLanguageElementMap =
    capability.switchMode === "dom-click"
      ? {
          ...existingRecipe?.languageElementMap,
          ...metadata?.languageElementMap,
        }
      : (existingRecipe?.languageElementMap ?? {});

  return {
    triggerSelectorHint:
      capability.triggerSelectorHint ??
      metadata?.triggerSelectorHint ??
      existingRecipe?.triggerSelectorHint,
    itemSelectorHint:
      capability.itemSelectorHint ?? metadata?.itemSelectorHint ?? existingRecipe?.itemSelectorHint,
    containerSelectorHint:
      capability.switchMode === "dom-click"
        ? (metadata?.containerSelectorHint ?? existingRecipe?.containerSelectorHint)
        : existingRecipe?.containerSelectorHint,
    activeItemHint:
      capability.switchMode === "dom-click"
        ? (metadata?.activeItemHint ?? existingRecipe?.activeItemHint)
        : existingRecipe?.activeItemHint,
    localeMap: stableLocaleMap,
    languageElementMap: stableLanguageElementMap,
  };
}

function buildSupportedLanguages(recipe: SiteLanguageRecipe): LanguageOption[] {
  return recipe.detectedLanguages.map((code) => ({
    code,
    label: getLocaleLabel(code),
    source: "site",
    available: Boolean(recipe.switchMode && recipe.switchMode !== "unknown"),
    active: recipe.currentLanguage === code,
  }));
}

export function recipeToCapability(recipe: SiteLanguageRecipe): RecipeCapabilityHydrationResult {
  return {
    source: "recipe",
    capability: {
      pageLang: recipe.currentLanguage,
      supportedLanguages: buildSupportedLanguages(recipe),
      switchMode: recipe.switchMode ?? "unknown",
      confidence: clamp(recipe.confidence),
      capabilitySource: "recipe",
      detectorHits: recipe.detectorHits,
      recipeMatched: true,
      recipeConfidence: recipe.confidence,
      triggerSelectorHint: recipe.triggerSelectorHint,
      itemSelectorHint: recipe.itemSelectorHint,
      localeMap: recipe.localeMap,
      evidence: recipe.source ? [`Recipe cache hit (${recipe.source})`] : undefined,
      lastRecipeVerification: recipe.source === "verified" ? "success" : "none",
    },
  };
}

export function shouldPromoteRecipeToVerified(capability: SiteLanguageCapability): boolean {
  return (
    capability.switchMode !== "unknown" &&
    capability.confidence >= VERIFIED_RECIPE_MIN_CONFIDENCE &&
    capability.supportedLanguages.some((language) => language.available)
  );
}

export function getCachedRecipe(
  url: string,
  options: RecipeCacheOptions = {},
): SiteLanguageRecipe | null {
  if (options.enabled === false) {
    incrementMetric("cache.recipe.miss", 1);
    return null;
  }

  const cacheKey = createRecipeCacheKey(url);
  if (!cacheKey) {
    incrementMetric("cache.recipe.miss", 1);
    return null;
  }

  const entry = recipeCache.get(cacheKey);
  const minConfidence = options.minConfidence ?? DEFAULT_MIN_RECIPE_CONFIDENCE;

  if (!entry) {
    incrementMetric("cache.recipe.miss", 1);
    return null;
  }

  if (!isFreshRecipe(entry)) {
    recipeCache.delete(cacheKey);
    incrementMetric("cache.recipe.miss", 1);
    return null;
  }

  if (entry.confidence < minConfidence) {
    incrementMetric("cache.recipe.miss", 1);
    return null;
  }

  incrementMetric("cache.recipe.hit", 1);
  return entry;
}

export async function hydrateRecipeCache(
  url: string,
  options: RecipeCacheOptions = {},
): Promise<void> {
  if (options.enabled === false) {
    return;
  }

  const cacheKey = createRecipeCacheKey(url);
  if (!cacheKey || recipeCache.has(cacheKey)) {
    return;
  }

  const storedCache = pruneRecipeEntries(await getStoredRecipeCache());
  const entry = storedCache[cacheKey];
  if (entry) {
    recipeCache.set(cacheKey, entry);
  }
}

async function invalidateRecipeDirect(url: string): Promise<void> {
  const cacheKey = createRecipeCacheKey(url);
  if (!cacheKey) {
    return;
  }

  recipeCache.delete(cacheKey);
  const stored = pruneRecipeEntries(await getStoredRecipeCache());
  delete stored[cacheKey];
  await setStoredRecipeCache(stored);
}

export async function invalidateRecipe(url: string): Promise<void> {
  const cacheKey = createRecipeCacheKey(url);
  if (!cacheKey) {
    return;
  }

  recipeCache.delete(cacheKey);

  if (shouldProxySharedStateMutation()) {
    await removeRecipeCacheViaProxy(url);
    return;
  }

  await invalidateRecipeDirect(url);
}

export async function getScopedRecipeCacheEntryCount(url: string): Promise<number> {
  const cacheKey = createRecipeCacheKey(url);
  if (!cacheKey) {
    return 0;
  }

  const stored = pruneRecipeEntries(await getStoredRecipeCache());
  return stored[cacheKey] ? 1 : 0;
}

function buildRecipeEntry(
  url: string,
  capability: SiteLanguageCapability,
  probes: DetectionProbeResult[],
  options: RecipeCacheOptions & { source?: SiteRecipeSource } = {},
): SiteLanguageRecipe | null {
  if (options.enabled === false) {
    return null;
  }

  const cacheKey = createRecipeCacheKey(url);
  if (!cacheKey) {
    return null;
  }

  const parsedUrl = new URL(url);
  const domMetadata = getDomMetadata(probes);
  const now = Date.now();
  const existingRecipe = recipeCache.get(cacheKey);
  const incomingSource = options.source ?? "heuristic";
  const source =
    existingRecipe?.source === "verified" && incomingSource !== "verified"
      ? "verified"
      : incomingSource;

  const stableHints = pickStableRecipeHints(capability, domMetadata, existingRecipe);

  const recipe: SiteLanguageRecipe = {
    version: RECIPE_CACHE_VERSION,
    host: parsedUrl.host,
    pathPattern: createRecipePathPattern(parsedUrl.pathname),
    detectedLanguages: uniqueBy(
      capability.supportedLanguages.map((language) => language.code),
      (code) => code,
    ),
    currentLanguage: capability.pageLang,
    switchMode: capability.switchMode,
    triggerSelectorHint: stableHints.triggerSelectorHint,
    itemSelectorHint: stableHints.itemSelectorHint,
    containerSelectorHint: stableHints.containerSelectorHint,
    activeItemHint: stableHints.activeItemHint,
    localeMap: stableHints.localeMap,
    languageElementMap: stableHints.languageElementMap,
    confidence: clamp(
      source === "verified"
        ? Math.max(capability.confidence, existingRecipe?.confidence ?? 0, 0.92)
        : Math.max(capability.confidence, existingRecipe?.confidence ?? 0),
    ),
    source,
    detectorHits: uniqueBy(
      [
        ...(existingRecipe?.detectorHits ?? []),
        ...probes
          .filter((probe) => probe.languages.length > 0 || probe.confidence > 0)
          .map((probe) => probe.detector),
        ...(capability.detectorHits ?? []),
      ],
      (value) => value,
    ),
    createdAt: existingRecipe?.createdAt ?? now,
    updatedAt: now,
    expiresAt: now + resolveRecipeTtlMs(options.ttlHours),
    lastVerifiedAt: source === "verified" ? now : existingRecipe?.lastVerifiedAt,
    verificationCount:
      source === "verified"
        ? (existingRecipe?.verificationCount ?? 0) + 1
        : existingRecipe?.verificationCount,
  };

  return recipe;
}

async function setCachedRecipeDirect(
  url: string,
  recipe: SiteLanguageRecipe,
): Promise<SiteLanguageRecipe | null> {
  const cacheKey = createRecipeCacheKey(url);
  if (!cacheKey) {
    return null;
  }

  recipeCache.set(cacheKey, recipe);

  const storedCache = pruneRecipeEntries(await getStoredRecipeCache());
  storedCache[cacheKey] = recipe;
  await setStoredRecipeCache(storedCache);

  return recipe;
}

export async function setCachedRecipe(
  url: string,
  capability: SiteLanguageCapability,
  probes: DetectionProbeResult[],
  options: RecipeCacheOptions & { source?: SiteRecipeSource } = {},
): Promise<SiteLanguageRecipe | null> {
  const cacheKey = createRecipeCacheKey(url);
  if (!cacheKey) {
    return null;
  }

  const recipe = buildRecipeEntry(url, capability, probes, options);
  if (!recipe) {
    return null;
  }

  recipeCache.set(cacheKey, recipe);

  if (shouldProxySharedStateMutation()) {
    await upsertRecipeCacheViaProxy(url, capability, probes, options);
    return recipe;
  }

  return setCachedRecipeDirect(url, recipe);
}

export async function promoteRecipeToVerified(
  url: string,
  capability: SiteLanguageCapability,
  probes: DetectionProbeResult[],
  options: RecipeCacheOptions = {},
): Promise<SiteLanguageRecipe | null> {
  if (!shouldPromoteRecipeToVerified(capability)) {
    return null;
  }

  return setCachedRecipe(url, capability, probes, {
    ...options,
    source: "verified",
  });
}

export async function getRecipeCacheSnapshot(): Promise<{
  entries: number;
}> {
  const storedCache = pruneRecipeEntries(await getStoredRecipeCache());
  return {
    entries: Object.keys(storedCache).length,
  };
}

async function clearRecipeCacheDirect(): Promise<void> {
  recipeCache.clear();
  await setStoredRecipeCache({});
}

export async function clearRecipeCache(): Promise<void> {
  recipeCache.clear();

  if (shouldProxySharedStateMutation()) {
    await clearRecipeCacheViaProxy();
    return;
  }

  await clearRecipeCacheDirect();
}
