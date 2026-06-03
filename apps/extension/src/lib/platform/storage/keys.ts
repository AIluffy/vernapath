import type { StorageItemKey } from "wxt/utils/storage";

const STORAGE_NAMESPACE = "page-language-switcher";

export const STORAGE_KEYS = {
  settings: `${STORAGE_NAMESPACE}:settings`,
  state: `${STORAGE_NAMESPACE}:state`,
  aiCatalog: `${STORAGE_NAMESPACE}:ai-catalog`,
  aiCredentials: `${STORAGE_NAMESPACE}:ai-credentials`,
  aiHealth: `${STORAGE_NAMESPACE}:ai-health`,
  recentProviderSummary: `${STORAGE_NAMESPACE}:recent-provider-summary`,
  capabilityCache: `${STORAGE_NAMESPACE}:capability-cache`,
  recipeCache: `${STORAGE_NAMESPACE}:recipe-cache`,
  translationCache: `${STORAGE_NAMESPACE}:translation-cache`,
  metrics: `${STORAGE_NAMESPACE}:metrics`,
  logs: `${STORAGE_NAMESPACE}:logs`,
  tabSessionState: `${STORAGE_NAMESPACE}:tab-session-state`,
} as const;

export function createLocalStorageItemKey(key: string): StorageItemKey {
  return `local:${key}` as StorageItemKey;
}
