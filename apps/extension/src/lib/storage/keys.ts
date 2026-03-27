const STORAGE_NAMESPACE = "page-language-switcher";

export const STORAGE_KEYS = {
  settings: `${STORAGE_NAMESPACE}:settings`,
  state: `${STORAGE_NAMESPACE}:state`,
  recentProviderSummary: `${STORAGE_NAMESPACE}:recent-provider-summary`,
  capabilityCache: `${STORAGE_NAMESPACE}:capability-cache`,
  recipeCache: `${STORAGE_NAMESPACE}:recipe-cache`,
  translationCache: `${STORAGE_NAMESPACE}:translation-cache`,
  metrics: `${STORAGE_NAMESPACE}:metrics`,
  logs: `${STORAGE_NAMESPACE}:logs`,
  tabSessionState: `${STORAGE_NAMESPACE}:tab-session-state`,
} as const;
