import { storage, type WxtStorageItem } from "wxt/utils/storage";
import type { AiCatalogSnapshot, AiCredentialStore, AiHealthStore } from "~/lib/domains/ai/types";
import type { CachedSiteCapabilityEntry } from "~/lib/domains/language/capability-cache";
import type { SiteLanguageRecipe } from "~/lib/domains/language/recipe-types";
import type { CachedTranslationResultEntry } from "~/lib/domains/translation/cache";
import type { MetricsSnapshot } from "~/lib/support/shared/metrics";
import type { RuntimeLogEvent } from "~/lib/support/shared/logger";
import type { TabRuntimeSessionState } from "~/lib/platform/runtime/session-state";
import type { ExtensionState } from "~/lib/platform/storage/state";
import { createLocalStorageItemKey, STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { storageLocalGet, storageLocalRemove, storageLocalSet } from "~/lib/platform/storage/local";

function defineLazyStorageItem<TValue>(
  key: string,
): WxtStorageItem<TValue | null, Record<string, never>> {
  const storageKey = createLocalStorageItemKey(key);
  let item: WxtStorageItem<TValue | null, Record<string, never>> | null = null;
  const getItem = () => {
    item ??= storage.defineItem<TValue>(storageKey);
    return item;
  };

  return {
    key: storageKey,
    get defaultValue() {
      return getItem().defaultValue;
    },
    get fallback() {
      return getItem().fallback;
    },
    getValue: async () => {
      const stored = await storageLocalGet<TValue>(key);
      return (stored[key] as TValue | undefined) ?? null;
    },
    getMeta: () => getItem().getMeta(),
    setValue: async (value) => {
      await storageLocalSet({ [key]: value });
    },
    setMeta: (properties) => getItem().setMeta(properties),
    removeValue: async () => {
      await storageLocalRemove(key);
    },
    removeMeta: (properties) => getItem().removeMeta(properties),
    watch: (callback) => getItem().watch(callback),
    migrate: () => getItem().migrate(),
  };
}

export const STORAGE_ITEMS = {
  settings: defineLazyStorageItem<Record<string, unknown>>(STORAGE_KEYS.settings),
  state: defineLazyStorageItem<ExtensionState>(STORAGE_KEYS.state),
  aiCatalog: defineLazyStorageItem<Pick<AiCatalogSnapshot, "providers" | "updatedAt" | "source">>(
    STORAGE_KEYS.aiCatalog,
  ),
  aiCredentials: defineLazyStorageItem<AiCredentialStore>(STORAGE_KEYS.aiCredentials),
  aiHealth: defineLazyStorageItem<AiHealthStore>(STORAGE_KEYS.aiHealth),
  recentProviderSummary: defineLazyStorageItem<unknown>(STORAGE_KEYS.recentProviderSummary),
  capabilityCache: defineLazyStorageItem<Record<string, CachedSiteCapabilityEntry>>(
    STORAGE_KEYS.capabilityCache,
  ),
  recipeCache: defineLazyStorageItem<Record<string, SiteLanguageRecipe>>(STORAGE_KEYS.recipeCache),
  translationCache: defineLazyStorageItem<Record<string, CachedTranslationResultEntry>>(
    STORAGE_KEYS.translationCache,
  ),
  metrics: defineLazyStorageItem<MetricsSnapshot>(STORAGE_KEYS.metrics),
  logs: defineLazyStorageItem<RuntimeLogEvent[]>(STORAGE_KEYS.logs),
  tabSessionState: defineLazyStorageItem<Record<string, TabRuntimeSessionState>>(
    STORAGE_KEYS.tabSessionState,
  ),
} as const;
