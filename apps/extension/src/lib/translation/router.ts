import {
  getTranslationProviderById,
  getTranslationProviderSelectionLabel,
  listRegisteredTranslationProviderIds,
  type ProviderPairSupportResult,
  type TranslationProviderContext,
  type TranslationProviderId,
  type TranslationRouteAttemptReasonCode,
  type TranslationRouteAttemptStage,
  type TranslationProviderStatus,
} from "~/lib/translation/providers/base";
import { filterRuntimeProviderIds, isRuntimeProviderEnabled } from "~/lib/runtime/feature-flags";
import { getSettings, type ExtensionSettings } from "~/lib/storage/settings";
import { getExtensionState } from "~/lib/storage/state";
import { recordProviderSelection } from "~/lib/shared/metrics";
import {
  buildTranslationProviderContext,
  getManagedTranslationProviderStatus,
  getPassiveTranslationProviderStatus,
  getTranslationProviderEnabled,
} from "~/lib/translation/provider-status";
import { resolveAnylangTransportPolicy } from "~/lib/translation/providers/anylang/transport-policy";
import type { TranslationRequest } from "~/lib/translation/types";

export interface TranslationRouterContext extends TranslationProviderContext {
  settings?: ExtensionSettings;
  excludedProviderIds?: TranslationProviderId[];
  allowedProviderIds?: TranslationProviderId[];
}

export interface ProviderAttemptTrace {
  providerId: TranslationProviderId;
  status: TranslationProviderStatus["state"];
  available: boolean;
  pairSupported: boolean;
  reasonCode: TranslationRouteAttemptReasonCode;
  stage: TranslationRouteAttemptStage;
  reason: string;
}

export interface TranslationRouteDecision {
  providerId: TranslationProviderId;
  providerContext: TranslationProviderContext;
  attempts: ProviderAttemptTrace[];
  reason: string;
}

interface ProviderCandidateEvaluation {
  providerId: TranslationProviderId;
  enabled: boolean;
  status: TranslationProviderStatus;
  pairSupport: ProviderPairSupportResult;
  policyAllowed: boolean;
  policyReasonCode?: TranslationRouteAttemptReasonCode;
  policyReason?: string;
}

const DEFAULT_PROVIDER_PRIORITY: TranslationProviderId[] = filterRuntimeProviderIds(
  listRegisteredTranslationProviderIds(),
) as TranslationProviderId[];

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
    if (isRuntimeProviderEnabled("mock")) {
      priority = moveBefore(priority, "mock", "webllm");
    }
  }

  if (currentMode === "lite" && settings.preferredFallbackProvider !== "webllm") {
    priority = moveBefore(priority, "wasm-nmt", "webllm");
  }

  return dedupeProviderIds(priority);
}

async function getPairSupport(
  providerId: TranslationProviderId,
  sourceLanguage: string | undefined,
  targetLanguage: string,
  context: TranslationProviderContext,
): Promise<ProviderPairSupportResult> {
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    return {
      supported: false,
      reason: `Provider ${providerId} is not registered.`,
    };
  }

  if (provider.supportsPair) {
    return provider.supportsPair(sourceLanguage, targetLanguage, context);
  }

  return {
    supported: true,
    reason:
      providerId === "mock"
        ? "Mock translation accepts every language pair as a deterministic last resort."
        : `${provider.meta.label} is treated as broadly capable when the provider is ready.`,
  };
}

function getAttemptReason(
  evaluation: ProviderCandidateEvaluation,
  currentMode: "lite" | "enhanced",
): string {
  if (!evaluation.enabled) {
    return `${evaluation.status.label} is disabled in settings.`;
  }

  if (!evaluation.policyAllowed) {
    return evaluation.policyReason ?? `${evaluation.status.label} is blocked by routing policy.`;
  }

  if (!evaluation.status.available) {
    return `${evaluation.status.label} is not ready: ${evaluation.status.detail}`;
  }

  if (!evaluation.pairSupport.supported) {
    return evaluation.pairSupport.reason;
  }

  return `${evaluation.status.label} is selected for ${currentMode} mode.`;
}

function getSelectionReason(providerId: TranslationProviderId): string {
  const provider = getTranslationProviderById(providerId);
  const label = getTranslationProviderSelectionLabel(providerId) ?? providerId;

  if (providerId === "wasm-nmt") {
    return "Selected WASM NMT because an offline deterministic fallback is available.";
  }

  if (providerId === "ollama") {
    return "Selected Ollama because the local provider is reachable and ranked highest.";
  }

  if (providerId === "webllm") {
    return "Selected WebLLM because it is ready and allowed by the current startup mode and translation policy.";
  }

  if (provider && provider.meta.capabilities?.providerFamily === "anylang") {
    return `Selected ${label} because the curated adapter is ready and allowed by the current transport policy.`;
  }

  return "Selected mock translation as the final deterministic fallback during tests.";
}

function evaluateProviderPolicy(
  providerId: TranslationProviderId,
  context: TranslationProviderContext,
): {
  allowed: boolean;
  reasonCode?: TranslationRouteAttemptReasonCode;
  reason?: string;
} {
  if (providerId !== "webllm") {
    return { allowed: true };
  }

  if (context.currentMode === "lite") {
    return {
      allowed: false,
      reasonCode: "blocked-by-mode",
      reason: "WebLLM translation is blocked in lite mode.",
    };
  }

  if (context.allowBrowserRuntimeTranslation === false) {
    return {
      allowed: false,
      reasonCode: "blocked-by-policy",
      reason: "WebLLM translation is blocked by the current translation task policy.",
    };
  }

  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    return { allowed: true };
  }

  const transportPolicy = resolveAnylangTransportPolicy({
    meta: provider.meta,
    context,
  });
  if (!transportPolicy.allowed) {
    return {
      allowed: false,
      reasonCode: transportPolicy.reasonCode,
      reason: transportPolicy.reason,
    };
  }

  return { allowed: true };
}

async function evaluateProviderCandidate(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  settings: ExtensionSettings,
  providerContext: TranslationProviderContext,
): Promise<ProviderCandidateEvaluation> {
  const enabled = getTranslationProviderEnabled(providerId, settings);
  const evaluationContext = {
    ...providerContext,
    enabled,
  };
  const [status, pairSupport] = await Promise.all([
    getManagedTranslationProviderStatus(providerId, settings, evaluationContext),
    getPairSupport(providerId, input.sourceLanguage, input.targetLanguage, evaluationContext),
  ]);
  const policy = evaluateProviderPolicy(providerId, providerContext);

  return {
    providerId,
    enabled,
    status,
    pairSupport,
    policyAllowed: policy.allowed,
    policyReasonCode: policy.reasonCode,
    policyReason: policy.reason,
  };
}

export async function resolveTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteDecision> {
  const settings = context?.settings ?? (await getSettings());
  const currentMode = context?.currentMode ?? (await resolveCurrentMode(settings));
  const providerContext = buildTranslationProviderContext(settings, {
    ...context,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    currentMode,
    eagerLifecycle: false,
    translationTask: context?.translationTask ?? "page-fallback",
    allowBrowserRuntimeTranslation:
      context?.allowBrowserRuntimeTranslation ?? currentMode === "enhanced",
  });

  const priority = (await buildProviderPriority(settings, currentMode)).filter(
    (providerId) =>
      !context?.excludedProviderIds?.includes(providerId) &&
      (!context?.allowedProviderIds || context.allowedProviderIds.includes(providerId)),
  );
  const attempts: ProviderAttemptTrace[] = [];

  for (const providerId of priority) {
    const evaluation = await evaluateProviderCandidate(
      providerId,
      input,
      settings,
      providerContext,
    );

    attempts.push({
      providerId,
      status: evaluation.status.state,
      available: evaluation.status.available,
      pairSupported: evaluation.pairSupport.supported,
      reasonCode: !evaluation.enabled
        ? "disabled"
        : !evaluation.policyAllowed
          ? (evaluation.policyReasonCode ?? "blocked-by-policy")
          : !evaluation.status.available
            ? "not-ready"
            : !evaluation.pairSupport.supported
              ? "pair-unsupported"
              : "selected",
      stage: "route",
      reason: getAttemptReason(evaluation, currentMode),
    });

    if (
      evaluation.enabled &&
      evaluation.policyAllowed &&
      evaluation.status.available &&
      evaluation.pairSupport.supported
    ) {
      const reason = getSelectionReason(providerId);
      recordProviderSelection(providerId, reason);
      return {
        providerId,
        providerContext: {
          ...providerContext,
          enabled: evaluation.enabled,
        },
        attempts,
        reason,
      };
    }
  }

  throw new Error(
    "No translation provider is currently ready and compatible with the requested language pair.",
  );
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
  const providerContext = buildTranslationProviderContext(settings, {
    ...context,
    currentMode,
    eagerLifecycle: false,
  });
  const providerIds = dedupeProviderIds([
    ...settings.providerPriorityOrder,
    ...DEFAULT_PROVIDER_PRIORITY,
  ]).filter((providerId) => isRuntimeProviderEnabled(providerId));

  return Promise.all(
    providerIds.map(async (providerId) => {
      const status = await getPassiveTranslationProviderStatus(providerId, settings, {
        ...providerContext,
        enabled: getTranslationProviderEnabled(providerId, settings),
      });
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
