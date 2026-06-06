import type { SettingsActionGroupContext } from "./settings-action-group-context";

export function createWebLlmSettingsActionGroup({
  bindAction,
  dependencies,
}: SettingsActionGroupContext) {
  const { actions } = dependencies;

  return {
    onEnabledChange: bindAction(
      "WebLLM enable",
      actions.saveWebllmEnabledValue,
      "WebLLM enabled state updated.",
    ),
    onAutoWarmupChange: bindAction(
      "WebLLM auto warmup",
      actions.saveWebllmAutoWarmupValue,
      "WebLLM auto warmup updated.",
    ),
    onModelChange: bindAction(
      "WebLLM model",
      actions.savePreferredWebllmModelValue,
      "WebLLM model updated.",
    ),
    onUseAsActiveProvider: bindAction(
      "WebLLM active provider",
      () => actions.saveActiveTranslationProviderValue("webllm"),
      "WebLLM selected as the active translation provider.",
    ),
    onInitialize: bindAction(
      "WebLLM download",
      actions.initializeWebLlmProvider,
      "WebLLM model download triggered.",
    ),
    onWarmup: bindAction("WebLLM warmup", actions.warmupWebLlmProvider, "WebLLM warmup triggered."),
    onRetry: bindAction("WebLLM retry", actions.retryWebLlmProvider, "WebLLM retry triggered."),
    onCancel: bindAction(
      "WebLLM cancel",
      actions.cancelWebLlmProvider,
      "WebLLM model load canceled.",
    ),
  };
}

export function createFallbackSettingsActionGroup({
  bindAction,
  dependencies,
}: SettingsActionGroupContext) {
  const { actions } = dependencies;

  return {
    onNativeFirstChange: bindAction(
      "Site language first",
      actions.saveNativeFirstEnabled,
      "Site language preference updated.",
    ),
    onActiveProviderChange: bindAction(
      "Active translation provider",
      actions.saveActiveTranslationProviderValue,
      "Active translation provider updated.",
    ),
    onProviderConfigFieldChange: bindAction<
      Parameters<typeof actions.saveActiveTranslationProviderConfigFieldValue>
    >(
      (providerId, fieldKey) => `${providerId} ${fieldKey}`,
      actions.saveActiveTranslationProviderConfigFieldValue,
      (_providerId, fieldKey) => `${fieldKey} updated.`,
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
    onInitializeWasmNmt: bindAction(
      "WASM NMT download",
      actions.initializeWasmNmtProvider,
      "WASM NMT language pair download triggered.",
    ),
    onRetryWasmNmt: bindAction(
      "WASM NMT retry",
      actions.retryWasmNmtProvider,
      "WASM NMT retry triggered.",
    ),
  };
}
