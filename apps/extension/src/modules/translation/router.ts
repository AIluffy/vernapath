import {
  getRegisteredTranslationProviders,
  getTranslationProviderById,
  initializeTranslationProvider,
} from "~/modules/translation/providers/registry";
import type {
  ProviderPairSupportResult,
  TranslationProviderAdapter,
  TranslationProviderContext,
  TranslationProviderId,
  TranslationProviderStatus,
} from "~/modules/translation/providers/base";
import { getSettings, type ExtensionSettings } from "~/modules/storage/settings";
import { getExtensionState } from "~/modules/storage/state";
import { recordProviderSelection } from "~/modules/shared/metrics";
import type { TranslationRequest } from "~/modules/translation/types";

export interface TranslationRouterContext extends TranslationProviderContext {
  settings?: ExtensionSettings;
  excludedProviderIds?: TranslationProviderId[];
}

export interface ProviderAttemptTrace {
  providerId: TranslationProviderId;
  status: TranslationProviderStatus["state"];
  available: boolean;
  pairSupported: boolean;
  reason: string;
}

export interface TranslationRouteDecision {
  provider: TranslationProviderAdapter;
  providerContext: TranslationProviderContext;
  attempts: ProviderAttemptTrace[];
  reason: string;
}

const DEFAULT_PROVIDER_PRIORITY: TranslationProviderId[] = [
  "ollama",
  "wasm-nmt",
  "webllm",
  "mock-translation",
];

function dedupeProviderIds(providerIds: TranslationProviderId[]): TranslationProviderId[] {
  return providerIds.filter(
    (providerId, index, collection) => collection.indexOf(providerId) === index,
  );
}

function moveToFront(
  providerIds: TranslationProviderId[],
  providerId: TranslationProviderId,
): TranslationProviderId[] {
  return dedupeProviderIds([providerId, ...providerIds]);
}

function moveBefore(
  providerIds: TranslationProviderId[],
  providerId: TranslationProviderId,
  beforeProviderId: TranslationProviderId,
): TranslationProviderId[] {
  const filtered = providerIds.filter((candidate) => candidate !== providerId);
  const beforeIndex = filtered.indexOf(beforeProviderId);
  if (beforeIndex === -1) {
    filtered.push(providerId);
    return filtered;
  }

  filtered.splice(beforeIndex, 0, providerId);
  return filtered;
}

async function resolveCurrentMode(settings: ExtensionSettings): Promise<"lite" | "enhanced"> {
  const extensionState = await getExtensionState();
  if (extensionState.lightweightMode || settings.startupMode === "lite") {
    return "lite";
  }

  return "enhanced";
}

export async function buildProviderPriority(
  settings: ExtensionSettings,
  currentMode: "lite" | "enhanced",
): Promise<TranslationProviderId[]> {
  let priority = dedupeProviderIds([
    ...settings.providerPriorityOrder,
    ...DEFAULT_PROVIDER_PRIORITY,
  ]);

  priority = moveToFront(priority, settings.preferredFallbackProvider);

  if (settings.preferOllama) {
    priority = moveToFront(priority, "ollama");
  }

  if (settings.preferOfflineFallback) {
    priority = moveToFront(priority, "wasm-nmt");
    priority = moveBefore(priority, "mock-translation", "webllm");
  }

  if (currentMode === "lite" && settings.preferredFallbackProvider !== "webllm") {
    priority = moveBefore(priority, "wasm-nmt", "webllm");
  }

  return dedupeProviderIds(priority);
}

function buildProviderContext(
  settings: ExtensionSettings,
  context?: TranslationRouterContext,
): TranslationProviderContext {
  return {
    baseUrl: context?.baseUrl ?? settings.ollamaBaseUrl,
    model: context?.model ?? settings.preferredWebllmModel,
    enabled: context?.enabled,
    autoWarmup: context?.autoWarmup ?? settings.webllmAutoWarmup,
    sourceLanguage: context?.sourceLanguage,
    targetLanguage: context?.targetLanguage,
    currentMode: context?.currentMode,
    timeoutMs: context?.timeoutMs,
  };
}

async function getPairSupport(
  provider: TranslationProviderAdapter,
  sourceLanguage: string | undefined,
  targetLanguage: string,
  context: TranslationProviderContext,
): Promise<ProviderPairSupportResult> {
  if (!provider.supportsPair) {
    return {
      supported: true,
      reason: "Provider does not expose pair constraints and is treated as broadly capable.",
    };
  }

  return provider.supportsPair(sourceLanguage, targetLanguage, context);
}

async function tryAutoInitializeProvider(
  providerId: TranslationProviderId,
  status: TranslationProviderStatus,
  settings: ExtensionSettings,
  context: TranslationProviderContext,
): Promise<TranslationProviderStatus> {
  if (
    providerId === "wasm-nmt" &&
    settings.wasmNmtEnabled &&
    settings.wasmNmtAutoInitialize &&
    (status.state === "download-required" || status.state === "checking")
  ) {
    return (
      (await initializeTranslationProvider("wasm-nmt", {
        ...context,
        enabled: settings.wasmNmtEnabled,
      })) ?? status
    );
  }

  if (
    providerId === "webllm" &&
    settings.webllmEnabled &&
    settings.webllmAutoWarmup &&
    status.state === "download-required"
  ) {
    return (
      (await initializeTranslationProvider("webllm", {
        ...context,
        enabled: settings.webllmEnabled,
        autoWarmup: settings.webllmAutoWarmup,
      })) ?? status
    );
  }

  return status;
}

export async function resolveTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteDecision> {
  const settings = context?.settings ?? (await getSettings());
  const currentMode = context?.currentMode ?? (await resolveCurrentMode(settings));
  const providerContext = buildProviderContext(settings, {
    ...context,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    currentMode,
  });

  const priority = (await buildProviderPriority(settings, currentMode)).filter(
    (providerId) => !context?.excludedProviderIds?.includes(providerId),
  );
  const attempts: ProviderAttemptTrace[] = [];

  for (const providerId of priority) {
    const provider = getTranslationProviderById(providerId);
    if (!provider) {
      continue;
    }

    const providerEnabled =
      providerId === "webllm"
        ? settings.webllmEnabled
        : providerId === "wasm-nmt"
          ? settings.wasmNmtEnabled
          : true;

    let status = await provider.getStatus({
      ...providerContext,
      enabled: providerEnabled,
    });
    status = await tryAutoInitializeProvider(providerId, status, settings, {
      ...providerContext,
      enabled: providerEnabled,
    });

    const pairSupport = await getPairSupport(provider, input.sourceLanguage, input.targetLanguage, {
      ...providerContext,
      enabled: providerEnabled,
    });

    const available = status.available;
    attempts.push({
      providerId,
      status: status.state,
      available,
      pairSupported: pairSupport.supported,
      reason: !providerEnabled
        ? `${provider.label} is disabled in settings.`
        : !available
          ? `${provider.label} is not ready: ${status.detail}`
          : !pairSupport.supported
            ? pairSupport.reason
            : `${provider.label} is selected for ${currentMode} mode.`,
    });

    if (providerEnabled && available && pairSupport.supported) {
      const reason =
        providerId === "wasm-nmt"
          ? "Selected WASM NMT because an offline deterministic fallback is available."
          : providerId === "ollama"
            ? "Selected Ollama because the local provider is reachable and ranked highest."
            : providerId === "webllm"
              ? "Selected WebLLM because it is ready and allowed by the current startup mode."
              : "Selected mock translation as the final deterministic fallback.";
      recordProviderSelection(providerId, reason);
      return {
        provider,
        providerContext: {
          ...providerContext,
          enabled: providerEnabled,
        },
        attempts,
        reason,
      };
    }
  }

  const mockProvider =
    getTranslationProviderById("mock-translation") ?? getRegisteredTranslationProviders()[0];

  recordProviderSelection(
    mockProvider.id,
    "No higher-priority provider was both ready and compatible with the current language pair, so the router fell back to mock translation.",
  );
  return {
    provider: mockProvider,
    providerContext: {
      ...providerContext,
      enabled: true,
    },
    attempts,
    reason:
      "No higher-priority provider was both ready and compatible with the current language pair, so the router fell back to mock translation.",
  };
}

export async function getFallbackProvider(
  context?: TranslationRouterContext,
): Promise<TranslationProviderAdapter> {
  return (
    await resolveTranslationProviderRoute(
      {
        sourceLanguage: context?.sourceLanguage,
        targetLanguage: context?.targetLanguage ?? "en",
      },
      context,
    )
  ).provider;
}

export async function getFallbackProviderStatuses(context?: TranslationRouterContext): Promise<
  Array<{
    provider: TranslationProviderAdapter;
    available: boolean;
  }>
> {
  const settings = context?.settings ?? (await getSettings());
  const providerContext = buildProviderContext(settings, context);

  return Promise.all(
    getRegisteredTranslationProviders().map(async (provider) => ({
      provider,
      available: await provider.isAvailable(providerContext),
    })),
  );
}

export async function getTranslationProvider(
  context?: TranslationRouterContext,
): Promise<TranslationProviderAdapter> {
  return (
    await resolveTranslationProviderRoute(
      {
        sourceLanguage: context?.sourceLanguage,
        targetLanguage: context?.targetLanguage ?? "en",
      },
      context,
    )
  ).provider;
}
