import type { SettingsActionGroupContext } from "./settings-action-group-context";

export function createProviderWorkspaceSettingsActionGroup({
  bindResultAction,
  dependencies,
}: SettingsActionGroupContext) {
  const {
    actions,
    clearFallbackApiKeyValue,
    saveFallbackApiKeyValue,
    saveProviderWorkspaceConfigFieldValue,
  } = dependencies;

  return {
    onSelectedProviderChange: bindResultAction(
      "Selected fallback provider",
      actions.saveSelectedFallbackProviderValue,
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
    onConnectAiProviderApiKey: bindResultAction<
      Parameters<typeof actions.connectAiProviderApiKeyValue>
    >(
      (providerId) => `${providerId} API key`,
      actions.connectAiProviderApiKeyValue,
      (providerId) => `${providerId} connected.`,
    ),
    onDisconnectAiProvider: bindResultAction<Parameters<typeof actions.disconnectAiProviderAction>>(
      (providerId) => `${providerId} disconnect`,
      actions.disconnectAiProviderAction,
      (providerId) => `${providerId} disconnected.`,
    ),
    onConnectOpenAiOAuth: bindResultAction<Parameters<typeof actions.connectOpenAiOAuthValue>>(
      "openai OAuth",
      actions.connectOpenAiOAuthValue,
      "openai connected.",
    ),
    onStartOpenAiOAuthDeviceCode: actions.requestOpenAiOAuthDeviceCodeAction,
    onConnectOpenAiOAuthDeviceCode: bindResultAction<
      Parameters<typeof actions.connectOpenAiOAuthDeviceCodeValue>
    >("openai OAuth device code", actions.connectOpenAiOAuthDeviceCodeValue, "openai connected."),
    onConnectLocalServerProvider: bindResultAction<
      Parameters<typeof actions.connectLocalServerProvider>
    >(
      (providerId) => `${providerId} local server`,
      actions.connectLocalServerProvider,
      (providerId) => `${providerId} local server connected.`,
    ),
    onConnectWebLlmRuntime: bindResultAction(
      "WebLLM connect",
      actions.connectWebLlmProvider,
      "WebLLM provider connected.",
    ),
    onConnectWasmNmtRuntime: bindResultAction(
      "WASM NMT connect",
      actions.connectWasmNmtProvider,
      "WASM NMT provider connected.",
    ),
    onInitializeWebLlm: bindResultAction(
      "WebLLM download",
      actions.initializeWebLlmProvider,
      "WebLLM model download triggered.",
    ),
    onRetryWebLlm: bindResultAction(
      "WebLLM retry",
      actions.retryWebLlmProvider,
      "WebLLM retry triggered.",
    ),
    onCancelWebLlm: bindResultAction(
      "WebLLM cancel",
      actions.cancelWebLlmProvider,
      "WebLLM model load canceled.",
    ),
    onInitializeWasm: bindResultAction(
      "WASM initialize",
      actions.initializeWasmNmtProvider,
      "WASM NMT initialization triggered.",
    ),
    onRetryWasm: bindResultAction(
      "WASM retry",
      actions.retryWasmNmtProvider,
      "WASM NMT retry triggered.",
    ),
    onClearWasmCaches: bindResultAction(
      "WASM cache clear",
      actions.clearWasmNmtCachesAction,
      "WASM NMT cached language pairs cleared.",
    ),
    onTestOllamaConnection: bindResultAction(
      "Ollama connection",
      actions.testOllamaConnection,
      "Ollama connection status refreshed.",
    ),
    onRefreshOllamaModels: bindResultAction(
      "Ollama models",
      actions.refreshOllamaModels,
      "Ollama model list refreshed.",
    ),
    onRefreshLocalServerModels: bindResultAction(
      (providerId) => `${providerId} models`,
      actions.refreshLocalServerModels,
      (providerId) => `${providerId} model list refreshed.`,
    ),
    onRefreshAiCatalog: bindResultAction(
      "AI catalog",
      actions.refreshAiCatalogAction,
      "AI catalog refreshed.",
    ),
    onAiSmallModelChange: bindResultAction(
      "AI small model",
      actions.saveAiSmallModelValue,
      "AI small model updated.",
    ),
    onAiEnabledProvidersChange: bindResultAction(
      "AI enabled providers",
      actions.saveAiEnabledProvidersValue,
      "AI enabled providers updated.",
    ),
    onAiDisabledProvidersChange: bindResultAction(
      "AI disabled providers",
      actions.saveAiDisabledProvidersValue,
      "AI disabled providers updated.",
    ),
    onAiRetryCountChange: bindResultAction(
      "AI retry count",
      actions.saveAiRetryCountValue,
      "AI retry count updated.",
    ),
    onAiTimeoutChange: bindResultAction(
      "AI timeout",
      actions.saveAiTimeoutValue,
      "AI timeout updated.",
    ),
    onAiCatalogMaxAgeChange: bindResultAction(
      "AI catalog age",
      actions.saveAiCatalogMaxAgeHoursValue,
      "AI catalog cache policy updated.",
    ),
    onAiProviderEnabledChange: bindResultAction<
      Parameters<typeof actions.saveAiProviderEnabledValue>
    >(
      (providerId) => `${providerId} availability`,
      actions.saveAiProviderEnabledValue,
      (providerId) => `${providerId} gateway availability updated.`,
    ),
    onAiCustomProviderChange: bindResultAction<
      Parameters<typeof actions.saveAiCustomProviderValue>
    >(
      (config) => `Custom provider ${config.providerId}`,
      actions.saveAiCustomProviderValue,
      (config) => `${config.providerId} saved.`,
    ),
    onAiProviderBaseUrlChange: bindResultAction<
      Parameters<typeof actions.saveAiProviderBaseUrlValue>
    >(
      (providerId) => `${providerId} base URL`,
      actions.saveAiProviderBaseUrlValue,
      (providerId) => `${providerId} base URL updated.`,
    ),
    onAiProviderDefaultModelChange: bindResultAction<
      Parameters<typeof actions.saveAiProviderDefaultModelValue>
    >(
      (providerId) => `${providerId} default model`,
      actions.saveAiProviderDefaultModelValue,
      (providerId) => `${providerId} default model updated.`,
    ),
    onRefreshAiProviderHealth: bindResultAction<
      Parameters<typeof actions.refreshAiProviderHealthAction>
    >(
      (providerId) => `${providerId} health`,
      actions.refreshAiProviderHealthAction,
      (providerId) => `${providerId} health refreshed.`,
    ),
    onRemoveAiCustomProvider: bindResultAction<
      Parameters<typeof actions.removeAiCustomProviderAction>
    >(
      (providerId) => `${providerId} remove`,
      actions.removeAiCustomProviderAction,
      (providerId) => `${providerId} removed.`,
    ),
    onOllamaAutoDetectChange: bindResultAction(
      "Ollama auto detect",
      actions.saveOllamaAutoDetectValue,
      "Ollama auto detect updated.",
    ),
  };
}
