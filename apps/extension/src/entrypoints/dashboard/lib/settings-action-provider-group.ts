import type { SettingsActionGroupContext } from "./settings-action-group-context";

export function createProvidersSettingsActionGroup({
  bindAction,
  dependencies,
}: SettingsActionGroupContext) {
  const { actions } = dependencies;

  return {
    onNativeFirstToggle: bindAction(
      "Site language first",
      actions.saveNativeFirstEnabled,
      "Site language preference updated.",
    ),
    onTestOllamaConnection: bindAction(
      "Ollama connection",
      actions.testOllamaConnection,
      "Ollama connection status refreshed.",
    ),
    onRefreshOllamaModels: bindAction(
      "Ollama models",
      actions.refreshOllamaModels,
      "Ollama model list refreshed.",
    ),
    onInitializeWebLlm: bindAction(
      "WebLLM download",
      actions.initializeWebLlmProvider,
      "WebLLM model download triggered.",
    ),
    onRetryWebLlm: bindAction(
      "WebLLM retry",
      actions.retryWebLlmProvider,
      "WebLLM retry triggered.",
    ),
    onCancelWebLlm: bindAction(
      "WebLLM cancel",
      actions.cancelWebLlmProvider,
      "WebLLM model load canceled.",
    ),
    onInitializeWasm: bindAction(
      "WASM initialize",
      actions.initializeWasmNmtProvider,
      "WASM NMT initialization triggered.",
    ),
    onRetryWasm: bindAction(
      "WASM retry",
      actions.retryWasmNmtProvider,
      "WASM NMT retry triggered.",
    ),
    onClearWasmCaches: bindAction(
      "WASM cache clear",
      actions.clearWasmNmtCachesAction,
      "WASM NMT cached language pairs cleared.",
    ),
    onRefreshAiCatalog: bindAction(
      "AI catalog",
      actions.refreshAiCatalogAction,
      "AI catalog refreshed.",
    ),
    onAiSmallModelChange: bindAction(
      "AI small model",
      actions.saveAiSmallModelValue,
      "AI small model updated.",
    ),
    onAiEnabledProvidersChange: bindAction(
      "AI enabled providers",
      actions.saveAiEnabledProvidersValue,
      "AI enabled providers updated.",
    ),
    onAiDisabledProvidersChange: bindAction(
      "AI disabled providers",
      actions.saveAiDisabledProvidersValue,
      "AI disabled providers updated.",
    ),
    onAiRetryCountChange: bindAction(
      "AI retry count",
      actions.saveAiRetryCountValue,
      "AI retry count updated.",
    ),
    onAiTimeoutChange: bindAction("AI timeout", actions.saveAiTimeoutValue, "AI timeout updated."),
    onAiCatalogMaxAgeChange: bindAction(
      "AI catalog age",
      actions.saveAiCatalogMaxAgeHoursValue,
      "AI catalog cache policy updated.",
    ),
    onAiProviderEnabledChange: bindAction<Parameters<typeof actions.saveAiProviderEnabledValue>>(
      (providerId) => `${providerId} availability`,
      actions.saveAiProviderEnabledValue,
      (providerId) => `${providerId} gateway availability updated.`,
    ),
    onAiCustomProviderChange: bindAction<Parameters<typeof actions.saveAiCustomProviderValue>>(
      (config) => `Custom provider ${config.providerId}`,
      actions.saveAiCustomProviderValue,
      (config) => `${config.providerId} saved.`,
    ),
    onAiProviderBaseUrlChange: bindAction<Parameters<typeof actions.saveAiProviderBaseUrlValue>>(
      (providerId) => `${providerId} base URL`,
      actions.saveAiProviderBaseUrlValue,
      (providerId) => `${providerId} base URL updated.`,
    ),
    onAiProviderDefaultModelChange: bindAction<
      Parameters<typeof actions.saveAiProviderDefaultModelValue>
    >(
      (providerId) => `${providerId} default model`,
      actions.saveAiProviderDefaultModelValue,
      (providerId) => `${providerId} default model updated.`,
    ),
    onAiProviderApiKeyChange: bindAction<Parameters<typeof actions.saveAiProviderApiKeyValue>>(
      (providerId) => `${providerId} API key`,
      actions.saveAiProviderApiKeyValue,
      (providerId) => `${providerId} API key updated.`,
    ),
    onRefreshAiProviderHealth: bindAction<Parameters<typeof actions.refreshAiProviderHealthAction>>(
      (providerId) => `${providerId} health`,
      actions.refreshAiProviderHealthAction,
      (providerId) => `${providerId} health refreshed.`,
    ),
    onClearAiProviderApiKey: bindAction<Parameters<typeof actions.clearAiProviderApiKeyAction>>(
      (providerId) => `${providerId} API key`,
      actions.clearAiProviderApiKeyAction,
      (providerId) => `${providerId} API key cleared.`,
    ),
    onRemoveAiCustomProvider: bindAction<Parameters<typeof actions.removeAiCustomProviderAction>>(
      (providerId) => `${providerId} remove`,
      actions.removeAiCustomProviderAction,
      (providerId) => `${providerId} removed.`,
    ),
    onOllamaAutoDetectChange: bindAction(
      "Ollama auto detect",
      actions.saveOllamaAutoDetectValue,
      "Ollama auto detect updated.",
    ),
  };
}
