import type { SettingsActionGroupContext } from "./settings-action-group-context";

export function createLanguageSettingsActionGroup({
  bindAction,
  dependencies,
}: SettingsActionGroupContext) {
  const { actions } = dependencies;

  return {
    onSourceLanguageChange: bindAction(
      "Source language",
      actions.saveSourceLanguageValue,
      "Source language updated.",
    ),
    onDefaultPageBehaviorChange: bindAction(
      "Default page behavior",
      actions.saveDefaultPageBehaviorValue,
      "Default page behavior updated.",
    ),
    onDetectionStrictnessChange: bindAction(
      "Detection strictness",
      actions.saveDetectionStrictnessValue,
      "Detection strictness updated.",
    ),
    onLocaleNormalizationChange: bindAction(
      "Locale normalization",
      actions.saveLocaleNormalizationStrategyValue,
      "Locale normalization strategy updated.",
    ),
    onMinConfidenceChange: bindAction(
      "Min confidence",
      actions.saveMinConfidenceValue,
      "Minimum confidence updated.",
    ),
    onShowFloatingSwitcherChange: bindAction(
      "Floating switcher",
      actions.saveShowFloatingSwitcherValue,
      "Floating switcher preference updated.",
    ),
    onLlmAssistChange: bindAction(
      "LLM recipe assist",
      actions.saveLlmRecipeAssistValue,
      "LLM-assisted detection updated.",
    ),
  };
}

export function createCacheSettingsActionGroup({
  bindAction,
  dependencies,
}: SettingsActionGroupContext) {
  const { actions } = dependencies;

  return {
    onStartupModeChange: bindAction(
      "Startup behavior",
      actions.saveAppStartBehavior,
      "Startup behavior updated.",
    ),
    onCacheEnabledChange: bindAction(
      "Capability cache",
      actions.saveCacheEnabledValue,
      "Capability cache updated.",
    ),
    onRecipeCacheEnabledChange: bindAction(
      "Recipe cache",
      actions.saveRecipeCacheEnabledValue,
      "Recipe cache updated.",
    ),
    onTranslationCacheEnabledChange: bindAction(
      "Translation cache",
      actions.saveTranslationCacheEnabledValue,
      "Translation cache updated.",
    ),
    onRecipeCacheTtlChange: bindAction(
      "Cache TTL",
      actions.saveRecipeCacheTtlValue,
      "Cache TTL updated.",
    ),
    onMaxCacheEntriesChange: bindAction(
      "Max cache entries",
      actions.saveMaxCacheEntriesValue,
      "Max cache entries updated.",
    ),
    onOllamaHealthCheckIntervalChange: bindAction(
      "Ollama health interval",
      actions.saveOllamaHealthCheckIntervalValue,
      "Ollama health check interval updated.",
    ),
    onWasmEnabledChange: bindAction(
      "WASM enable",
      actions.saveWasmNmtEnabledValue,
      "WASM NMT enabled state updated.",
    ),
    onWasmAutoInitializeChange: bindAction(
      "WASM auto init",
      actions.saveWasmNmtAutoInitializeValue,
      "WASM auto initialize updated.",
    ),
    onResetCapabilityCache: bindAction(
      "Reset capability cache",
      actions.resetCapabilityCacheAction,
      "Capability cache reset.",
    ),
    onResetRecipeCache: bindAction(
      "Reset recipe cache",
      actions.resetRecipeCacheAction,
      "Recipe cache reset.",
    ),
    onResetTranslationCache: bindAction(
      "Reset translation cache",
      actions.resetTranslationCacheAction,
      "Translation cache reset.",
    ),
    onResetProviderStates: bindAction(
      "Reset provider states",
      actions.resetProviderStatesAction,
      "Provider states reset.",
    ),
    onResetAllSettings: bindAction(
      "Reset all settings",
      actions.resetAllSettingsAction,
      "All settings reset to defaults.",
    ),
  };
}

export function createDiagnosticsSettingsActionGroup({
  bindAction,
  dependencies,
}: SettingsActionGroupContext) {
  const { actions } = dependencies;

  return {
    onDebugChange: bindAction("Debug logs", actions.saveDebugValue, "Debug logging updated."),
    onDiagnosticsEnabledChange: bindAction(
      "Diagnostics",
      actions.saveDiagnosticsEnabledValue,
      "Diagnostics updated.",
    ),
    onPerformanceTracingChange: bindAction(
      "Performance tracing",
      actions.savePerformanceTracingEnabledValue,
      "Performance tracing updated.",
    ),
    onMaxRecentLogsChange: bindAction(
      "Max recent logs",
      actions.saveMaxRecentLogsValue,
      "Max recent logs updated.",
    ),
  };
}
