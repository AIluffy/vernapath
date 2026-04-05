import { isRuntimeProviderEnabled } from "~/lib/runtime/feature-flags";
import type { ExtensionSettings } from "~/lib/storage/settings";
import {
  getTranslationProviderById,
  translateBatchWithRegisteredTranslationProvider,
  translateWithRegisteredTranslationProvider,
  type TranslationProviderContext,
  type TranslationProviderId,
  type TranslationProviderStatus,
} from "~/lib/translation/providers/base";
import type { TranslationTextRequest } from "~/lib/translation/types";
import type { TranslationBatchRequest } from "../../../../../packages/translation-runtime/src/index.js";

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

  const provider = getTranslationProviderById(providerId);
  if (provider?.meta.capabilities?.defaultEnabled === false) {
    return false;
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
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing AI provider ${providerId}`);
  }
  let status = await provider.getStatus({
    ...context,
    enabled,
  });

  if (
    context.eagerLifecycle !== false &&
    enabled &&
    providerId === "wasm-nmt" &&
    settings.wasmNmtAutoInitialize &&
    (status.state === "download-required" || status.state === "checking")
  ) {
    status =
      (await provider.initialize?.({
        ...context,
        enabled,
      })) ?? status;
  }

  if (
    providerId === "webllm" &&
    context.eagerLifecycle !== false &&
    enabled &&
    settings.webllmAutoWarmup &&
    context.currentMode === "enhanced"
  ) {
    if (status.state === "download-required" || status.state === "error") {
      status =
        (await provider.initialize?.({
          ...context,
          enabled,
        })) ?? status;
    }

    if (status.state === "ready") {
      status =
        (await provider.warmup?.({
          ...context,
          enabled,
        })) ?? status;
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
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing translation provider ${providerId}`);
  }

  return provider.getStatus({
    ...context,
    enabled,
  });
}

export async function runManagedTranslationProviderTask(
  task: "provider.get-status" | "provider.initialize" | "provider.warmup",
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  context: TranslationProviderContext,
): Promise<TranslationProviderStatus> {
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing translation provider ${providerId}`);
  }

  const resolvedContext = {
    ...context,
    enabled: resolveProviderEnabled(providerId, settings, context),
  };

  if (task === "provider.get-status") {
    return provider.getStatus(resolvedContext);
  }

  if (task === "provider.initialize") {
    return (await provider.initialize?.(resolvedContext)) ?? provider.getStatus(resolvedContext);
  }

  return (await provider.warmup?.(resolvedContext)) ?? provider.getStatus(resolvedContext);
}

export async function translateWithManagedTranslationProvider(
  providerId: TranslationProviderId,
  request: TranslationTextRequest,
  context?: TranslationProviderContext,
): Promise<string> {
  return translateWithRegisteredTranslationProvider(providerId, request, context);
}

export async function translateBatchWithManagedTranslationProvider(
  providerId: TranslationProviderId,
  request: TranslationBatchRequest,
  context?: TranslationProviderContext,
): Promise<string[]> {
  return translateBatchWithRegisteredTranslationProvider(providerId, request, context);
}
