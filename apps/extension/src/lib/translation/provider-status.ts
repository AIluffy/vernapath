import { getAiProviderById } from "~/lib/ai/registry";
import { warmupWebLlmRuntime } from "~/lib/ai/runtime/webllm-runtime";
import { isRuntimeProviderEnabled } from "~/lib/runtime/feature-flags";
import type { ExtensionSettings } from "~/lib/storage/settings";
import {
  isManagedAiTranslationProviderId,
  type TranslationProviderContext,
  type TranslationProviderId,
  type TranslationProviderStatus,
  toTranslationProviderStatusFromAiState,
} from "~/lib/translation/providers/base";
import { wasmNmtTranslationProvider } from "~/lib/translation/providers/wasm-nmt";

export function getTranslationProviderEnabled(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
): boolean {
  if (!isRuntimeProviderEnabled(providerId)) {
    return false;
  }

  if (providerId === "webllm") {
    return settings.webllmEnabled;
  }

  if (providerId === "wasm-nmt") {
    return settings.wasmNmtEnabled;
  }

  return true;
}

export function buildTranslationProviderContext(
  settings: ExtensionSettings,
  overrides: Partial<TranslationProviderContext> = {},
): TranslationProviderContext {
  const currentMode =
    overrides.currentMode ?? (settings.startupMode === "lite" ? "lite" : "enhanced");

  return {
    baseUrl: overrides.baseUrl ?? settings.ollamaBaseUrl,
    model: overrides.model ?? settings.preferredWebllmModel,
    enabled: overrides.enabled,
    autoWarmup: overrides.autoWarmup ?? settings.webllmAutoWarmup,
    eagerLifecycle: overrides.eagerLifecycle ?? true,
    translationTask: overrides.translationTask ?? "page-fallback",
    allowBrowserRuntimeTranslation:
      overrides.allowBrowserRuntimeTranslation ?? currentMode === "enhanced",
    sourceLanguage: overrides.sourceLanguage,
    targetLanguage: overrides.targetLanguage,
    currentMode,
    timeoutMs: overrides.timeoutMs,
  };
}

function resolveProviderEnabled(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  context: TranslationProviderContext,
): boolean {
  return context.enabled ?? getTranslationProviderEnabled(providerId, settings);
}

export async function getManagedTranslationProviderStatus(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  context: TranslationProviderContext,
): Promise<TranslationProviderStatus> {
  const enabled = resolveProviderEnabled(providerId, settings, context);

  if (providerId === "wasm-nmt") {
    let status = await wasmNmtTranslationProvider.getStatus({
      ...context,
      enabled,
    });

    if (
      context.eagerLifecycle !== false &&
      enabled &&
      settings.wasmNmtAutoInitialize &&
      (status.state === "download-required" || status.state === "checking")
    ) {
      status =
        (await wasmNmtTranslationProvider.initialize?.({
          ...context,
          enabled,
        })) ?? status;
    }

    return status;
  }

  if (!isManagedAiTranslationProviderId(providerId)) {
    throw new Error(`Missing AI provider ${providerId}`);
  }

  const provider = getAiProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing AI provider ${providerId}`);
  }

  let status = toTranslationProviderStatusFromAiState(await provider.getStatus());

  if (
    providerId === "webllm" &&
    context.eagerLifecycle !== false &&
    enabled &&
    settings.webllmAutoWarmup &&
    context.currentMode === "enhanced"
  ) {
    if (status.state === "download-required" || status.state === "error") {
      await provider.ensureReady?.();
      status = toTranslationProviderStatusFromAiState(await provider.getStatus());
    }

    if (status.state === "ready") {
      await warmupWebLlmRuntime(context.model);
      status = toTranslationProviderStatusFromAiState(await provider.getStatus());
    }
  }

  return status;
}

export async function getPassiveTranslationProviderStatus(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  context: TranslationProviderContext,
): Promise<TranslationProviderStatus> {
  const enabled = resolveProviderEnabled(providerId, settings, context);

  if (providerId === "wasm-nmt") {
    return wasmNmtTranslationProvider.getStatus({
      ...context,
      enabled,
    });
  }

  if (!isManagedAiTranslationProviderId(providerId)) {
    throw new Error(`Missing AI provider ${providerId}`);
  }

  const provider = getAiProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing AI provider ${providerId}`);
  }

  return toTranslationProviderStatusFromAiState(await provider.getStatus());
}
