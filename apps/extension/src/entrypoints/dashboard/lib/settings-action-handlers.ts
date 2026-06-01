import * as defaultSettingsActions from "./app-settings-actions";
import type { AppSettingsSummary } from "./app-settings-summary";

export type SettingsActionResult = boolean | void;

export type RunSettingsAction = (
  label: string,
  action: () => Promise<AppSettingsSummary>,
  successMessage?: string,
) => SettingsActionResult | Promise<SettingsActionResult>;

type ActionText<TArgs extends unknown[]> = string | ((...args: TArgs) => string);
type SummaryAction<TArgs extends unknown[]> = (...args: TArgs) => Promise<AppSettingsSummary>;
export type SettingsActionDependencies = typeof defaultSettingsActions;
type SettingsActionHandler<TArgs extends unknown[]> = (...args: TArgs) => void | Promise<void>;
type ResultSettingsActionHandler<TArgs extends unknown[]> = (
  ...args: TArgs
) => SettingsActionResult | Promise<SettingsActionResult>;

function resolveActionText<TArgs extends unknown[]>(text: ActionText<TArgs>, args: TArgs): string {
  return typeof text === "function" ? text(...args) : text;
}

function isPromiseLike<T>(value: unknown): value is Promise<T> {
  return (
    Boolean(value) &&
    (typeof value === "object" || typeof value === "function") &&
    "then" in (value as Record<string, unknown>)
  );
}

function toVoidActionResult(
  result: SettingsActionResult | Promise<SettingsActionResult>,
): void | Promise<void> {
  if (isPromiseLike<SettingsActionResult>(result)) {
    return result.then(() => undefined);
  }
}

function createActionBinder(runAction: RunSettingsAction) {
  return function bindAction<TArgs extends unknown[]>(
    label: ActionText<TArgs>,
    action: SummaryAction<TArgs>,
    successMessage?: ActionText<TArgs>,
  ): SettingsActionHandler<TArgs> {
    return (...args) => {
      const result = runAction(
        resolveActionText(label, args),
        () => action(...args),
        successMessage ? resolveActionText(successMessage, args) : undefined,
      );
      return toVoidActionResult(result);
    };
  };
}

function createResultActionBinder(runAction: RunSettingsAction) {
  return function bindResultAction<TArgs extends unknown[]>(
    label: ActionText<TArgs>,
    action: SummaryAction<TArgs>,
    successMessage?: ActionText<TArgs>,
  ): ResultSettingsActionHandler<TArgs> {
    return (...args) => {
      return runAction(
        resolveActionText(label, args),
        () => action(...args),
        successMessage ? resolveActionText(successMessage, args) : undefined,
      );
    };
  };
}

export function createSettingsActionHandlers(
  runAction: RunSettingsAction,
  actionOverrides: Partial<SettingsActionDependencies> = {},
) {
  const {
    cancelWebLlmProvider,
    clearAiProviderApiKeyAction,
    clearWasmNmtCachesAction,
    connectAiProviderApiKeyValue,
    connectLocalServerProvider,
    connectOpenAiOAuthDeviceCodeValue,
    connectOpenAiOAuthValue,
    connectWasmNmtProvider,
    connectWebLlmProvider,
    disconnectAiProviderAction,
    initializeWasmNmtProvider,
    initializeWebLlmProvider,
    refreshAiCatalogAction,
    refreshAiProviderHealthAction,
    refreshLocalServerModels,
    refreshOllamaModels,
    removeAiCustomProviderAction,
    requestOpenAiOAuthDeviceCodeAction,
    resetAllSettingsAction,
    resetCapabilityCacheAction,
    resetProviderStatesAction,
    resetRecipeCacheAction,
    resetTranslationCacheAction,
    retryWasmNmtProvider,
    retryWebLlmProvider,
    saveAiCatalogMaxAgeHoursValue,
    saveAiCustomProviderValue,
    saveAiDisabledProvidersValue,
    saveAiEnabledProvidersValue,
    saveAiProviderApiKeyValue,
    saveAiProviderBaseUrlValue,
    saveAiProviderDefaultModelValue,
    saveAiProviderEnabledValue,
    saveAiRetryCountValue,
    saveAiSmallModelValue,
    saveAiTimeoutValue,
    saveAppStartBehavior,
    saveAutoFallbackValue,
    saveAutoSwitchToDefaultLanguage,
    saveCacheEnabledValue,
    saveDebugValue,
    saveDefaultLanguage,
    saveDefaultPageBehaviorValue,
    saveDetectionStrictnessValue,
    saveDiagnosticsEnabledValue,
    saveLlmRecipeAssistValue,
    saveLocaleNormalizationStrategyValue,
    saveMaxCacheEntriesValue,
    saveMaxRecentLogsValue,
    saveMinConfidenceValue,
    saveNativeFirstEnabled,
    saveOllamaAutoDetectValue,
    saveOllamaHealthCheckIntervalValue,
    savePerformanceTracingEnabledValue,
    savePreferredWebllmModelValue,
    saveProviderModel,
    saveRecipeCacheEnabledValue,
    saveRecipeCacheTtlValue,
    saveSelectedFallbackProviderConfigFieldValue,
    saveSelectedFallbackProviderValue,
    saveShowFloatingSwitcherValue,
    saveSourceLanguageValue,
    saveThemePreferenceValue,
    saveTranslationCacheEnabledValue,
    saveWasmNmtAutoInitializeValue,
    saveWasmNmtEnabledValue,
    saveWebllmAutoWarmupValue,
    saveWebllmEnabledValue,
    testOllamaConnection,
    warmupWebLlmProvider,
  } = {
    ...defaultSettingsActions,
    ...actionOverrides,
  };
  const bindAction = createActionBinder(runAction);
  const bindResultAction = createResultActionBinder(runAction);
  const saveFallbackApiKeyValue = (
    providerId: Parameters<typeof saveSelectedFallbackProviderConfigFieldValue>[0],
    apiKeyRef: string,
  ) => saveSelectedFallbackProviderConfigFieldValue(providerId, "apiKeyRef", apiKeyRef);
  const clearFallbackApiKeyValue = (
    providerId: Parameters<typeof saveSelectedFallbackProviderConfigFieldValue>[0],
  ) => saveSelectedFallbackProviderConfigFieldValue(providerId, "apiKeyRef", "");
  const saveProviderWorkspaceConfigFieldValue = (
    providerId: Parameters<typeof saveSelectedFallbackProviderConfigFieldValue>[0],
    fieldKey: string,
    value: string | boolean | number,
    isSelectedFallback = false,
  ) => {
    if (fieldKey === "model" && !isSelectedFallback) {
      return saveProviderModel(providerId, String(value));
    }

    return saveSelectedFallbackProviderConfigFieldValue(providerId, fieldKey, value);
  };

  return {
    basic: {
      onDefaultLanguageChange: bindAction(
        "Default language",
        saveDefaultLanguage,
        "Default language updated.",
      ),
      onSourceLanguageChange: bindAction(
        "Source language",
        saveSourceLanguageValue,
        "Source language updated.",
      ),
      onShowPageLanguageButtonChange: bindAction(
        "Page language button",
        saveShowFloatingSwitcherValue,
        "Page language button preference updated.",
      ),
      onDefaultPageBehaviorChange: bindAction(
        "Page language offer",
        saveDefaultPageBehaviorValue,
        "Page language offer updated.",
      ),
      onUseSiteLanguageWhenAvailableChange: bindAction(
        "Site language",
        saveNativeFirstEnabled,
        "Site language preference updated.",
      ),
      onTranslationEngineChange: bindAction(
        "Translation engine",
        saveSelectedFallbackProviderValue,
        "Translation engine updated.",
      ),
      onAskBeforeRemoteProvidersChange: bindAction(
        "Remote confirmation",
        saveAutoFallbackValue,
        "Remote confirmation preference updated.",
      ),
    },
    general: {
      onDefaultLanguageChange: bindAction(
        "Default language",
        saveDefaultLanguage,
        "Default language updated.",
      ),
      onThemeChange: bindAction("Theme", saveThemePreferenceValue, "Theme preference updated."),
      onStartupModeChange: bindAction(
        "App start behavior",
        saveAppStartBehavior,
        "Startup behavior updated.",
      ),
      onNativeFirstChange: bindAction(
        "Site language first",
        saveNativeFirstEnabled,
        "Site language preference updated.",
      ),
      onAutoSwitchChange: bindAction(
        "Auto switch",
        saveAutoSwitchToDefaultLanguage,
        "Auto switch preference updated.",
      ),
    },
    providers: {
      onNativeFirstToggle: bindAction(
        "Site language first",
        saveNativeFirstEnabled,
        "Site language preference updated.",
      ),
      onTestOllamaConnection: bindAction(
        "Ollama connection",
        testOllamaConnection,
        "Ollama connection status refreshed.",
      ),
      onRefreshOllamaModels: bindAction(
        "Ollama models",
        refreshOllamaModels,
        "Ollama model list refreshed.",
      ),
      onInitializeWebLlm: bindAction(
        "WebLLM download",
        initializeWebLlmProvider,
        "WebLLM model download triggered.",
      ),
      onRetryWebLlm: bindAction("WebLLM retry", retryWebLlmProvider, "WebLLM retry triggered."),
      onCancelWebLlm: bindAction(
        "WebLLM cancel",
        cancelWebLlmProvider,
        "WebLLM model load canceled.",
      ),
      onInitializeWasm: bindAction(
        "WASM initialize",
        initializeWasmNmtProvider,
        "WASM NMT initialization triggered.",
      ),
      onRetryWasm: bindAction("WASM retry", retryWasmNmtProvider, "WASM NMT retry triggered."),
      onClearWasmCaches: bindAction(
        "WASM cache clear",
        clearWasmNmtCachesAction,
        "WASM NMT cached language pairs cleared.",
      ),
      onReselectMockProvider: bindAction(
        "Mock provider",
        () => saveSelectedFallbackProviderValue("mock"),
        "Mock provider selected.",
      ),
      onRefreshAiCatalog: bindAction("AI catalog", refreshAiCatalogAction, "AI catalog refreshed."),
      onAiSmallModelChange: bindAction(
        "AI small model",
        saveAiSmallModelValue,
        "AI small model updated.",
      ),
      onAiEnabledProvidersChange: bindAction(
        "AI enabled providers",
        saveAiEnabledProvidersValue,
        "AI enabled providers updated.",
      ),
      onAiDisabledProvidersChange: bindAction(
        "AI disabled providers",
        saveAiDisabledProvidersValue,
        "AI disabled providers updated.",
      ),
      onAiRetryCountChange: bindAction(
        "AI retry count",
        saveAiRetryCountValue,
        "AI retry count updated.",
      ),
      onAiTimeoutChange: bindAction("AI timeout", saveAiTimeoutValue, "AI timeout updated."),
      onAiCatalogMaxAgeChange: bindAction(
        "AI catalog age",
        saveAiCatalogMaxAgeHoursValue,
        "AI catalog cache policy updated.",
      ),
      onAiProviderEnabledChange: bindAction<Parameters<typeof saveAiProviderEnabledValue>>(
        (providerId) => `${providerId} availability`,
        saveAiProviderEnabledValue,
        (providerId) => `${providerId} gateway availability updated.`,
      ),
      onAiCustomProviderChange: bindAction<Parameters<typeof saveAiCustomProviderValue>>(
        (config) => `Custom provider ${config.providerId}`,
        saveAiCustomProviderValue,
        (config) => `${config.providerId} saved.`,
      ),
      onAiProviderBaseUrlChange: bindAction<Parameters<typeof saveAiProviderBaseUrlValue>>(
        (providerId) => `${providerId} base URL`,
        saveAiProviderBaseUrlValue,
        (providerId) => `${providerId} base URL updated.`,
      ),
      onAiProviderDefaultModelChange: bindAction<
        Parameters<typeof saveAiProviderDefaultModelValue>
      >(
        (providerId) => `${providerId} default model`,
        saveAiProviderDefaultModelValue,
        (providerId) => `${providerId} default model updated.`,
      ),
      onAiProviderApiKeyChange: bindAction<Parameters<typeof saveAiProviderApiKeyValue>>(
        (providerId) => `${providerId} API key`,
        saveAiProviderApiKeyValue,
        (providerId) => `${providerId} API key updated.`,
      ),
      onRefreshAiProviderHealth: bindAction<Parameters<typeof refreshAiProviderHealthAction>>(
        (providerId) => `${providerId} health`,
        refreshAiProviderHealthAction,
        (providerId) => `${providerId} health refreshed.`,
      ),
      onClearAiProviderApiKey: bindAction<Parameters<typeof clearAiProviderApiKeyAction>>(
        (providerId) => `${providerId} API key`,
        clearAiProviderApiKeyAction,
        (providerId) => `${providerId} API key cleared.`,
      ),
      onRemoveAiCustomProvider: bindAction<Parameters<typeof removeAiCustomProviderAction>>(
        (providerId) => `${providerId} remove`,
        removeAiCustomProviderAction,
        (providerId) => `${providerId} removed.`,
      ),
      onOllamaAutoDetectChange: bindAction(
        "Ollama auto detect",
        saveOllamaAutoDetectValue,
        "Ollama auto detect updated.",
      ),
    },
    providerWorkspace: {
      onSelectedProviderChange: bindResultAction(
        "Selected fallback provider",
        saveSelectedFallbackProviderValue,
        "Selected fallback provider updated.",
      ),
      onProviderConfigFieldChange: bindResultAction<
        Parameters<typeof saveProviderWorkspaceConfigFieldValue>
      >(
        (providerId, fieldKey) => `${providerId} ${fieldKey}`,
        saveProviderWorkspaceConfigFieldValue,
        (_providerId, fieldKey) => `${fieldKey} updated.`,
      ),
      onConnectFallbackApiKey: bindResultAction(
        (providerId) => `${providerId} API key`,
        saveFallbackApiKeyValue,
        (providerId) => `${providerId} API key saved.`,
      ),
      onDisconnectFallbackApiKey: bindResultAction(
        (providerId) => `${providerId} API key`,
        clearFallbackApiKeyValue,
        (providerId) => `${providerId} API key cleared.`,
      ),
      onConnectAiProviderApiKey: bindResultAction<Parameters<typeof connectAiProviderApiKeyValue>>(
        (providerId) => `${providerId} API key`,
        connectAiProviderApiKeyValue,
        (providerId) => `${providerId} connected.`,
      ),
      onDisconnectAiProvider: bindResultAction<Parameters<typeof disconnectAiProviderAction>>(
        (providerId) => `${providerId} disconnect`,
        disconnectAiProviderAction,
        (providerId) => `${providerId} disconnected.`,
      ),
      onConnectOpenAiOAuth: bindResultAction<Parameters<typeof connectOpenAiOAuthValue>>(
        "openai OAuth",
        connectOpenAiOAuthValue,
        "openai connected.",
      ),
      onStartOpenAiOAuthDeviceCode: requestOpenAiOAuthDeviceCodeAction,
      onConnectOpenAiOAuthDeviceCode: bindResultAction<
        Parameters<typeof connectOpenAiOAuthDeviceCodeValue>
      >("openai OAuth device code", connectOpenAiOAuthDeviceCodeValue, "openai connected."),
      onConnectLocalServerProvider: bindResultAction<Parameters<typeof connectLocalServerProvider>>(
        (providerId) => `${providerId} local server`,
        connectLocalServerProvider,
        (providerId) => `${providerId} local server connected.`,
      ),
      onConnectWebLlmRuntime: bindResultAction(
        "WebLLM connect",
        connectWebLlmProvider,
        "WebLLM provider connected.",
      ),
      onConnectWasmNmtRuntime: bindResultAction(
        "WASM NMT connect",
        connectWasmNmtProvider,
        "WASM NMT provider connected.",
      ),
      onInitializeWebLlm: bindResultAction(
        "WebLLM download",
        initializeWebLlmProvider,
        "WebLLM model download triggered.",
      ),
      onRetryWebLlm: bindResultAction(
        "WebLLM retry",
        retryWebLlmProvider,
        "WebLLM retry triggered.",
      ),
      onCancelWebLlm: bindResultAction(
        "WebLLM cancel",
        cancelWebLlmProvider,
        "WebLLM model load canceled.",
      ),
      onInitializeWasm: bindResultAction(
        "WASM initialize",
        initializeWasmNmtProvider,
        "WASM NMT initialization triggered.",
      ),
      onRetryWasm: bindResultAction(
        "WASM retry",
        retryWasmNmtProvider,
        "WASM NMT retry triggered.",
      ),
      onClearWasmCaches: bindResultAction(
        "WASM cache clear",
        clearWasmNmtCachesAction,
        "WASM NMT cached language pairs cleared.",
      ),
      onTestOllamaConnection: bindResultAction(
        "Ollama connection",
        testOllamaConnection,
        "Ollama connection status refreshed.",
      ),
      onRefreshOllamaModels: bindResultAction(
        "Ollama models",
        refreshOllamaModels,
        "Ollama model list refreshed.",
      ),
      onRefreshLocalServerModels: bindResultAction(
        (providerId) => `${providerId} models`,
        refreshLocalServerModels,
        (providerId) => `${providerId} model list refreshed.`,
      ),
      onRefreshAiCatalog: bindResultAction(
        "AI catalog",
        refreshAiCatalogAction,
        "AI catalog refreshed.",
      ),
      onAiSmallModelChange: bindResultAction(
        "AI small model",
        saveAiSmallModelValue,
        "AI small model updated.",
      ),
      onAiEnabledProvidersChange: bindResultAction(
        "AI enabled providers",
        saveAiEnabledProvidersValue,
        "AI enabled providers updated.",
      ),
      onAiDisabledProvidersChange: bindResultAction(
        "AI disabled providers",
        saveAiDisabledProvidersValue,
        "AI disabled providers updated.",
      ),
      onAiRetryCountChange: bindResultAction(
        "AI retry count",
        saveAiRetryCountValue,
        "AI retry count updated.",
      ),
      onAiTimeoutChange: bindResultAction("AI timeout", saveAiTimeoutValue, "AI timeout updated."),
      onAiCatalogMaxAgeChange: bindResultAction(
        "AI catalog age",
        saveAiCatalogMaxAgeHoursValue,
        "AI catalog cache policy updated.",
      ),
      onAiProviderEnabledChange: bindResultAction<Parameters<typeof saveAiProviderEnabledValue>>(
        (providerId) => `${providerId} availability`,
        saveAiProviderEnabledValue,
        (providerId) => `${providerId} gateway availability updated.`,
      ),
      onAiCustomProviderChange: bindResultAction<Parameters<typeof saveAiCustomProviderValue>>(
        (config) => `Custom provider ${config.providerId}`,
        saveAiCustomProviderValue,
        (config) => `${config.providerId} saved.`,
      ),
      onAiProviderBaseUrlChange: bindResultAction<Parameters<typeof saveAiProviderBaseUrlValue>>(
        (providerId) => `${providerId} base URL`,
        saveAiProviderBaseUrlValue,
        (providerId) => `${providerId} base URL updated.`,
      ),
      onAiProviderDefaultModelChange: bindResultAction<
        Parameters<typeof saveAiProviderDefaultModelValue>
      >(
        (providerId) => `${providerId} default model`,
        saveAiProviderDefaultModelValue,
        (providerId) => `${providerId} default model updated.`,
      ),
      onRefreshAiProviderHealth: bindResultAction<Parameters<typeof refreshAiProviderHealthAction>>(
        (providerId) => `${providerId} health`,
        refreshAiProviderHealthAction,
        (providerId) => `${providerId} health refreshed.`,
      ),
      onRemoveAiCustomProvider: bindResultAction<Parameters<typeof removeAiCustomProviderAction>>(
        (providerId) => `${providerId} remove`,
        removeAiCustomProviderAction,
        (providerId) => `${providerId} removed.`,
      ),
      onOllamaAutoDetectChange: bindResultAction(
        "Ollama auto detect",
        saveOllamaAutoDetectValue,
        "Ollama auto detect updated.",
      ),
    },
    webllm: {
      onEnabledChange: bindAction(
        "WebLLM enable",
        saveWebllmEnabledValue,
        "WebLLM enabled state updated.",
      ),
      onAutoWarmupChange: bindAction(
        "WebLLM auto warmup",
        saveWebllmAutoWarmupValue,
        "WebLLM auto warmup updated.",
      ),
      onModelChange: bindAction(
        "WebLLM model",
        savePreferredWebllmModelValue,
        "WebLLM model updated.",
      ),
      onUseAsFallback: bindAction(
        "WebLLM fallback",
        () => saveSelectedFallbackProviderValue("webllm"),
        "WebLLM selected for fallback translation.",
      ),
      onInitialize: bindAction(
        "WebLLM download",
        initializeWebLlmProvider,
        "WebLLM model download triggered.",
      ),
      onWarmup: bindAction("WebLLM warmup", warmupWebLlmProvider, "WebLLM warmup triggered."),
      onRetry: bindAction("WebLLM retry", retryWebLlmProvider, "WebLLM retry triggered."),
      onCancel: bindAction("WebLLM cancel", cancelWebLlmProvider, "WebLLM model load canceled."),
    },
    language: {
      onSourceLanguageChange: bindAction(
        "Source language",
        saveSourceLanguageValue,
        "Source language updated.",
      ),
      onDefaultPageBehaviorChange: bindAction(
        "Default page behavior",
        saveDefaultPageBehaviorValue,
        "Default page behavior updated.",
      ),
      onDetectionStrictnessChange: bindAction(
        "Detection strictness",
        saveDetectionStrictnessValue,
        "Detection strictness updated.",
      ),
      onLocaleNormalizationChange: bindAction(
        "Locale normalization",
        saveLocaleNormalizationStrategyValue,
        "Locale normalization strategy updated.",
      ),
      onMinConfidenceChange: bindAction(
        "Min confidence",
        saveMinConfidenceValue,
        "Minimum confidence updated.",
      ),
      onShowFloatingSwitcherChange: bindAction(
        "Floating switcher",
        saveShowFloatingSwitcherValue,
        "Floating switcher preference updated.",
      ),
      onLlmAssistChange: bindAction(
        "LLM recipe assist",
        saveLlmRecipeAssistValue,
        "LLM-assisted detection updated.",
      ),
    },
    fallback: {
      onNativeFirstChange: bindAction(
        "Site language first",
        saveNativeFirstEnabled,
        "Site language preference updated.",
      ),
      onSelectedProviderChange: bindAction(
        "Selected fallback provider",
        saveSelectedFallbackProviderValue,
        "Selected fallback provider updated.",
      ),
      onProviderConfigFieldChange: bindAction<
        Parameters<typeof saveSelectedFallbackProviderConfigFieldValue>
      >(
        (providerId, fieldKey) => `${providerId} ${fieldKey}`,
        saveSelectedFallbackProviderConfigFieldValue,
        (_providerId, fieldKey) => `${fieldKey} updated.`,
      ),
      onInitializeWebLlm: bindAction(
        "WebLLM download",
        initializeWebLlmProvider,
        "WebLLM model download triggered.",
      ),
      onRetryWebLlm: bindAction("WebLLM retry", retryWebLlmProvider, "WebLLM retry triggered."),
      onCancelWebLlm: bindAction(
        "WebLLM cancel",
        cancelWebLlmProvider,
        "WebLLM model load canceled.",
      ),
      onInitializeWasmNmt: bindAction(
        "WASM NMT download",
        initializeWasmNmtProvider,
        "WASM NMT language pair download triggered.",
      ),
      onRetryWasmNmt: bindAction(
        "WASM NMT retry",
        retryWasmNmtProvider,
        "WASM NMT retry triggered.",
      ),
    },
    cache: {
      onStartupModeChange: bindAction(
        "Startup behavior",
        saveAppStartBehavior,
        "Startup behavior updated.",
      ),
      onCacheEnabledChange: bindAction(
        "Capability cache",
        saveCacheEnabledValue,
        "Capability cache updated.",
      ),
      onRecipeCacheEnabledChange: bindAction(
        "Recipe cache",
        saveRecipeCacheEnabledValue,
        "Recipe cache updated.",
      ),
      onTranslationCacheEnabledChange: bindAction(
        "Translation cache",
        saveTranslationCacheEnabledValue,
        "Translation cache updated.",
      ),
      onRecipeCacheTtlChange: bindAction(
        "Cache TTL",
        saveRecipeCacheTtlValue,
        "Cache TTL updated.",
      ),
      onMaxCacheEntriesChange: bindAction(
        "Max cache entries",
        saveMaxCacheEntriesValue,
        "Max cache entries updated.",
      ),
      onOllamaHealthCheckIntervalChange: bindAction(
        "Ollama health interval",
        saveOllamaHealthCheckIntervalValue,
        "Ollama health check interval updated.",
      ),
      onWasmEnabledChange: bindAction(
        "WASM enable",
        saveWasmNmtEnabledValue,
        "WASM NMT enabled state updated.",
      ),
      onWasmAutoInitializeChange: bindAction(
        "WASM auto init",
        saveWasmNmtAutoInitializeValue,
        "WASM auto initialize updated.",
      ),
      onResetCapabilityCache: bindAction(
        "Reset capability cache",
        resetCapabilityCacheAction,
        "Capability cache reset.",
      ),
      onResetRecipeCache: bindAction(
        "Reset recipe cache",
        resetRecipeCacheAction,
        "Recipe cache reset.",
      ),
      onResetTranslationCache: bindAction(
        "Reset translation cache",
        resetTranslationCacheAction,
        "Translation cache reset.",
      ),
      onResetProviderStates: bindAction(
        "Reset provider states",
        resetProviderStatesAction,
        "Provider states reset.",
      ),
      onResetAllSettings: bindAction(
        "Reset all settings",
        resetAllSettingsAction,
        "All settings reset to defaults.",
      ),
    },
    diagnostics: {
      onDebugChange: bindAction("Debug logs", saveDebugValue, "Debug logging updated."),
      onDiagnosticsEnabledChange: bindAction(
        "Diagnostics",
        saveDiagnosticsEnabledValue,
        "Diagnostics updated.",
      ),
      onPerformanceTracingChange: bindAction(
        "Performance tracing",
        savePerformanceTracingEnabledValue,
        "Performance tracing updated.",
      ),
      onMaxRecentLogsChange: bindAction(
        "Max recent logs",
        saveMaxRecentLogsValue,
        "Max recent logs updated.",
      ),
    },
  };
}
