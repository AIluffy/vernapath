import {
  dispatchAiProviderTask,
  dispatchAiTranslate,
  dispatchAiTranslateBatch,
} from "~/lib/ai/dispatcher";
import { isRuntimeProviderEnabled } from "~/lib/runtime/feature-flags";
import { getProviderSettingsEntry, type ExtensionSettings } from "~/lib/storage/settings";
import {
  getTranslationProviderById,
  getTranslationProviderTransport,
  isManagedAiTranslationProviderId,
  toTranslationProviderStatusFromAiState,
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

  const provider = getTranslationProviderById(providerId);
  const providerSettings = getProviderSettingsEntry(settings, providerId);
  if (typeof providerSettings.enabled === "boolean") {
    return providerSettings.enabled;
  }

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
    transport: overrides.transport,
    baseUrl: overrides.baseUrl,
    model: overrides.model,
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

export function buildProviderScopedTranslationProviderContext(
  settings: ExtensionSettings,
  providerId: TranslationProviderId,
  overrides: Partial<TranslationProviderContext> = {},
): TranslationProviderContext {
  const providerSettings = getProviderSettingsEntry(settings, providerId);

  return buildTranslationProviderContext(settings, {
    ...overrides,
    transport: overrides.transport ?? providerSettings.transport,
    baseUrl: overrides.baseUrl ?? providerSettings.baseUrl,
    model: overrides.model ?? providerSettings.model,
    enabled: overrides.enabled ?? providerSettings.enabled,
  });
}

function resolveProviderEnabled(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  context: TranslationProviderContext,
): boolean {
  return context.enabled ?? getTranslationProviderEnabled(providerId, settings);
}

function createDisabledTranslationProviderStatus(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  context: TranslationProviderContext,
): TranslationProviderStatus {
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing translation provider ${providerId}`);
  }

  return {
    id: provider.id,
    kind: provider.kind,
    label: provider.meta.label,
    description: provider.meta.description,
    transport: getTranslationProviderTransport(providerId, context) ?? provider.meta.transport,
    state: "disabled",
    available: false,
    detail: `${provider.meta.label} is disabled in settings.`,
    checkedAt: new Date().toISOString(),
    supportedLanguagePairs: provider.meta.supportedLanguagePairs,
    setupRequirements: provider.meta.setupRequirements,
    capabilities: provider.meta.capabilities,
  };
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
  if (!enabled) {
    return createDisabledTranslationProviderStatus(providerId, settings, context);
  }

  if (isManagedAiTranslationProviderId(providerId)) {
    const taskInput = {
      providerId,
      model: context.model,
      baseUrl: context.baseUrl,
      transport: context.transport,
    } as const;

    let status = toTranslationProviderStatusFromAiState(
      (
        await dispatchAiProviderTask({
          task: "provider.get-status",
          ...taskInput,
        })
      ).state,
    );

    if (
      providerId === "webllm" &&
      context.eagerLifecycle !== false &&
      settings.webllmAutoWarmup &&
      context.currentMode === "enhanced"
    ) {
      if (status.state === "download-required" || status.state === "error") {
        status = toTranslationProviderStatusFromAiState(
          (
            await dispatchAiProviderTask({
              task: "provider.initialize",
              ...taskInput,
            })
          ).state,
        );
      }

      if (status.state === "ready") {
        status = toTranslationProviderStatusFromAiState(
          (
            await dispatchAiProviderTask({
              task: "provider.warmup",
              ...taskInput,
            })
          ).state,
        );
      }
    }

    return status;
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
  if (!enabled) {
    return createDisabledTranslationProviderStatus(providerId, settings, context);
  }

  if (isManagedAiTranslationProviderId(providerId)) {
    const result = await dispatchAiProviderTask({
      task: "provider.get-status",
      providerId,
      model: context.model,
      baseUrl: context.baseUrl,
      transport: context.transport,
    });

    return toTranslationProviderStatusFromAiState(result.state);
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

  if (isManagedAiTranslationProviderId(providerId)) {
    const result = await dispatchAiProviderTask({
      task,
      providerId,
      model: resolvedContext.model,
      baseUrl: resolvedContext.baseUrl,
      transport: resolvedContext.transport,
    });

    return toTranslationProviderStatusFromAiState(result.state);
  }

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
  if (isManagedAiTranslationProviderId(providerId)) {
    const result = await dispatchAiTranslate({
      providerId,
      sourceLang: request.sourceLanguage,
      targetLang: request.targetLanguage,
      text: request.text,
      model: context?.model,
      baseUrl: context?.baseUrl,
      transport: context?.transport,
    });

    return result.text;
  }

  return translateWithRegisteredTranslationProvider(providerId, request, context);
}

export async function translateBatchWithManagedTranslationProvider(
  providerId: TranslationProviderId,
  request: TranslationBatchRequest,
  context?: TranslationProviderContext,
): Promise<string[]> {
  if (isManagedAiTranslationProviderId(providerId)) {
    const result = await dispatchAiTranslateBatch({
      providerId,
      sourceLang: request.sourceLanguage,
      targetLang: request.targetLanguage,
      texts: request.texts,
      model: context?.model,
      baseUrl: context?.baseUrl,
      transport: context?.transport,
    });

    return result.texts;
  }

  return translateBatchWithRegisteredTranslationProvider(providerId, request, context);
}
