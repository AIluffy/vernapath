import {
  dispatchExecutionProviderTask,
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "~/lib/support/execution-providers/dispatcher";
import { isRuntimeProviderEnabled } from "~/lib/platform/runtime/feature-flags";
import type { SettingsState } from "~/lib/domains/settings/store";
import {
  getProviderSettingsEntry,
  type TranslationSettings,
} from "~/lib/domains/translation/settings-store";
import {
  getTranslationProviderById,
  getTranslationProviderTransport,
  type TranslationProviderContext,
  type TranslationProviderId,
  type TranslationProviderStatus,
} from "~/lib/domains/translation/providers/base";
import type { TranslationTextRequest } from "~/lib/domains/translation/types";
import type { TranslationBatchRequest } from "~/lib/domains/translation-runtime/index.js";

type ProviderSettingsWithExecutionHints = ReturnType<typeof getProviderSettingsEntry> & {
  loadPolicy?: TranslationProviderContext["loadPolicy"];
  registryUrl?: string;
  prompt?: string;
};

export type TranslationProviderSettings = Pick<SettingsState, "startupMode"> &
  Pick<TranslationSettings, "fallbackTranslation">;

export function getTranslationProviderEnabled(
  providerId: TranslationProviderId,
  settings: Pick<TranslationSettings, "fallbackTranslation">,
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
  settings: Pick<SettingsState, "startupMode">,
  overrides: Partial<TranslationProviderContext> = {},
): TranslationProviderContext {
  const currentMode =
    overrides.currentMode ?? (settings.startupMode === "lite" ? "lite" : "enhanced");

  return {
    transport: overrides.transport,
    baseUrl: overrides.baseUrl,
    model: overrides.model,
    prompt: overrides.prompt,
    apiKeyRef: overrides.apiKeyRef,
    region: overrides.region,
    registryUrl: overrides.registryUrl,
    enabled: overrides.enabled,
    loadPolicy: overrides.loadPolicy,
    eagerLifecycle: overrides.eagerLifecycle ?? true,
    translationTask: overrides.translationTask ?? "page-fallback",
    autoFallback: overrides.autoFallback,
    allowBrowserRuntimeTranslation: overrides.allowBrowserRuntimeTranslation ?? true,
    sourceLanguage: overrides.sourceLanguage,
    targetLanguage: overrides.targetLanguage,
    currentMode,
    timeoutMs: overrides.timeoutMs,
  };
}

export function buildProviderScopedTranslationProviderContext(
  settings: TranslationProviderSettings,
  providerId: TranslationProviderId,
  overrides: Partial<TranslationProviderContext> = {},
): TranslationProviderContext {
  const providerSettings = getProviderSettingsEntry(
    settings,
    providerId,
  ) as ProviderSettingsWithExecutionHints;

  return buildTranslationProviderContext(settings, {
    ...overrides,
    transport: overrides.transport ?? providerSettings.transport,
    baseUrl: overrides.baseUrl ?? providerSettings.baseUrl,
    model: overrides.model ?? providerSettings.model,
    prompt: overrides.prompt ?? providerSettings.prompt,
    apiKeyRef: overrides.apiKeyRef ?? providerSettings.apiKeyRef,
    region: overrides.region ?? providerSettings.region,
    registryUrl: overrides.registryUrl ?? providerSettings.registryUrl,
    loadPolicy: overrides.loadPolicy ?? providerSettings.loadPolicy,
    enabled: overrides.enabled ?? providerSettings.enabled,
  });
}

function resolveProviderEnabled(
  providerId: TranslationProviderId,
  settings: Pick<TranslationSettings, "fallbackTranslation">,
  context: TranslationProviderContext,
): boolean {
  return context.enabled ?? getTranslationProviderEnabled(providerId, settings);
}

function createDisabledTranslationProviderStatus(
  providerId: TranslationProviderId,
  settings: Pick<TranslationSettings, "fallbackTranslation">,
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

async function getLiveTranslationProviderStatus(
  providerId: TranslationProviderId,
  settings: TranslationProviderSettings,
  context: TranslationProviderContext,
): Promise<TranslationProviderStatus> {
  const enabled = resolveProviderEnabled(providerId, settings, context);
  if (!enabled) {
    return createDisabledTranslationProviderStatus(providerId, settings, context);
  }

  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing translation provider ${providerId}`);
  }

  const result = await dispatchExecutionProviderTask("provider.get-status", providerId, {
    ...context,
    enabled,
  });

  return result.status;
}

export async function getManagedTranslationProviderStatus(
  providerId: TranslationProviderId,
  settings: TranslationProviderSettings,
  context: TranslationProviderContext,
): Promise<TranslationProviderStatus> {
  return getLiveTranslationProviderStatus(providerId, settings, context);
}

export async function getPassiveTranslationProviderStatus(
  providerId: TranslationProviderId,
  settings: TranslationProviderSettings,
  context: TranslationProviderContext,
): Promise<TranslationProviderStatus> {
  return getLiveTranslationProviderStatus(providerId, settings, context);
}

export async function runManagedTranslationProviderTask(
  task: "provider.get-status" | "provider.initialize" | "provider.warmup",
  providerId: TranslationProviderId,
  settings: TranslationProviderSettings,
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
  if (resolvedContext.enabled === false) {
    return createDisabledTranslationProviderStatus(providerId, settings, resolvedContext);
  }

  const result = await dispatchExecutionProviderTask(task, providerId, resolvedContext);
  return result.status;
}

export async function translateWithManagedTranslationProvider(
  providerId: TranslationProviderId,
  request: TranslationTextRequest,
  context?: TranslationProviderContext,
): Promise<string> {
  const result = await dispatchExecutionTranslate(
    {
      providerId,
      sourceLanguage: request.sourceLanguage,
      targetLanguage: request.targetLanguage,
      text: request.text,
    },
    context,
  );

  return result.texts[0] ?? request.text;
}

export async function translateBatchWithManagedTranslationProvider(
  providerId: TranslationProviderId,
  request: TranslationBatchRequest,
  context?: TranslationProviderContext,
): Promise<string[]> {
  const result = await dispatchExecutionTranslateBatch(
    {
      providerId,
      sourceLanguage: request.sourceLanguage,
      targetLanguage: request.targetLanguage,
      texts: request.texts,
    },
    context,
  );

  return result.texts;
}
