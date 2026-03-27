import { getAiProviderById } from "~/modules/ai/registry";
import { warmupWebLlmRuntime } from "~/modules/ai/runtime/webllm-runtime";
import {
  type ProviderPairSupportResult,
  type TranslationProviderContext,
  type TranslationProviderId,
  type TranslationProviderStatus,
  toTranslationProviderStatusFromAiState,
} from "~/modules/translation/providers/base";
import { wasmNmtTranslationProvider } from "~/modules/translation/providers/wasm-nmt";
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
  providerId: TranslationProviderId;
  providerContext: TranslationProviderContext;
  attempts: ProviderAttemptTrace[];
  reason: string;
}

const DEFAULT_PROVIDER_PRIORITY: TranslationProviderId[] = ["ollama", "wasm-nmt", "webllm", "mock"];

function dedupeProviderIds(providerIds: readonly TranslationProviderId[]): TranslationProviderId[] {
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
    priority = moveBefore(priority, "mock", "webllm");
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
  providerId: TranslationProviderId,
  sourceLanguage: string | undefined,
  targetLanguage: string,
  context: TranslationProviderContext,
): Promise<ProviderPairSupportResult> {
  if (providerId === "wasm-nmt") {
    return (
      (await wasmNmtTranslationProvider.supportsPair?.(
        sourceLanguage,
        targetLanguage,
        context,
      )) ?? {
        supported: true,
        reason: "WASM NMT did not advertise pair constraints for this request.",
      }
    );
  }

  return {
    supported: true,
    reason:
      providerId === "mock"
        ? "Mock translation accepts every language pair as a deterministic last resort."
        : `${providerId} is treated as broadly capable when the provider is ready.`,
  };
}

async function getManagedProviderStatus(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  context: TranslationProviderContext,
): Promise<TranslationProviderStatus> {
  if (providerId === "wasm-nmt") {
    let status = await wasmNmtTranslationProvider.getStatus({
      ...context,
      enabled: settings.wasmNmtEnabled,
    });

    if (
      settings.wasmNmtEnabled &&
      settings.wasmNmtAutoInitialize &&
      (status.state === "download-required" || status.state === "checking")
    ) {
      status =
        (await wasmNmtTranslationProvider.initialize?.({
          ...context,
          enabled: settings.wasmNmtEnabled,
        })) ?? status;
    }

    return status;
  }

  const provider = getAiProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing AI provider ${providerId}`);
  }

  let status = toTranslationProviderStatusFromAiState(await provider.getStatus());

  if (
    providerId === "webllm" &&
    settings.webllmEnabled &&
    settings.webllmAutoWarmup &&
    context.currentMode === "enhanced"
  ) {
    if (status.state === "download-required" || status.state === "checking") {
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

async function getPassiveProviderStatus(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  context: TranslationProviderContext,
): Promise<TranslationProviderStatus> {
  if (providerId === "wasm-nmt") {
    return wasmNmtTranslationProvider.getStatus({
      ...context,
      enabled: settings.wasmNmtEnabled,
    });
  }

  const provider = getAiProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing AI provider ${providerId}`);
  }

  return toTranslationProviderStatusFromAiState(await provider.getStatus());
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
    const providerEnabled =
      providerId === "webllm"
        ? settings.webllmEnabled
        : providerId === "wasm-nmt"
          ? settings.wasmNmtEnabled
          : true;

    const status = await getManagedProviderStatus(providerId, settings, {
      ...providerContext,
      enabled: providerEnabled,
    });
    const pairSupport = await getPairSupport(
      providerId,
      input.sourceLanguage,
      input.targetLanguage,
      {
        ...providerContext,
        enabled: providerEnabled,
      },
    );

    attempts.push({
      providerId,
      status: status.state,
      available: status.available,
      pairSupported: pairSupport.supported,
      reason: !providerEnabled
        ? `${status.label} is disabled in settings.`
        : !status.available
          ? `${status.label} is not ready: ${status.detail}`
          : !pairSupport.supported
            ? pairSupport.reason
            : `${status.label} is selected for ${currentMode} mode.`,
    });

    if (providerEnabled && status.available && pairSupport.supported) {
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
        providerId,
        providerContext: {
          ...providerContext,
          enabled: providerEnabled,
        },
        attempts,
        reason,
      };
    }
  }

  recordProviderSelection(
    "mock",
    "No higher-priority provider was both ready and compatible with the current language pair, so the router fell back to mock translation.",
  );

  return {
    providerId: "mock",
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
): Promise<TranslationProviderId> {
  return (
    await resolveTranslationProviderRoute(
      {
        sourceLanguage: context?.sourceLanguage,
        targetLanguage: context?.targetLanguage ?? "en",
      },
      context,
    )
  ).providerId;
}

export async function getFallbackProviderStatuses(context?: TranslationRouterContext): Promise<
  Array<{
    providerId: TranslationProviderId;
    available: boolean;
  }>
> {
  const settings = context?.settings ?? (await getSettings());
  const currentMode = context?.currentMode ?? (await resolveCurrentMode(settings));
  const providerContext = buildProviderContext(settings, {
    ...context,
    currentMode,
  });
  const providerIds = dedupeProviderIds([
    ...settings.providerPriorityOrder,
    ...DEFAULT_PROVIDER_PRIORITY,
  ]);

  return Promise.all(
    providerIds.map(async (providerId) => {
      const status = await getPassiveProviderStatus(providerId, settings, providerContext);
      return {
        providerId,
        available: status.available,
      };
    }),
  );
}

export async function getTranslationProvider(
  context?: TranslationRouterContext,
): Promise<TranslationProviderId> {
  return (
    await resolveTranslationProviderRoute(
      {
        sourceLanguage: context?.sourceLanguage,
        targetLanguage: context?.targetLanguage ?? "en",
      },
      context,
    )
  ).providerId;
}
