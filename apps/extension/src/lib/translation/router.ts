import { matchLocaleLoose } from "~/lib/language/normalization/locale-matcher";
import type { SiteLanguageCapability } from "~/lib/language/types";
import {
  getTranslationProviderById,
  getTranslationProviderSelectionLabel,
  listRegisteredTranslationProviderIds,
  type ProviderPairSupportResult,
  type TranslationProviderContext,
  type TranslationProviderId,
  type TranslationRouteAttemptReasonCode,
  type TranslationProviderStatus,
} from "~/lib/translation/providers/base";
import { filterRuntimeProviderIds, isRuntimeProviderEnabled } from "~/lib/runtime/feature-flags";
import {
  getEnabledProviderPriorityOrder,
  getSettings,
  type ExtensionSettings,
} from "~/lib/storage/settings";
import { getExtensionState } from "~/lib/storage/state";
import { recordProviderSelection } from "~/lib/shared/metrics";
import {
  buildProviderScopedTranslationProviderContext,
  buildTranslationProviderContext,
  getManagedTranslationProviderStatus,
  getPassiveTranslationProviderStatus,
  getTranslationProviderEnabled,
} from "~/lib/translation/provider-status";
import { resolveAnylangTransportPolicy } from "~/lib/translation/providers/anylang/transport-policy";
import type { LatestRouteTraceAttempt, TranslationRequest } from "~/lib/translation/types";

export interface TranslationRouterContext extends TranslationProviderContext {
  settings?: ExtensionSettings;
  excludedProviderIds?: TranslationProviderId[];
  allowedProviderIds?: TranslationProviderId[];
}

export interface ProviderAttemptTrace extends LatestRouteTraceAttempt {}

export interface TranslationRouteDecision {
  providerId: TranslationProviderId;
  providerContext: TranslationProviderContext;
  attempts: ProviderAttemptTrace[];
  reason: string;
}

export interface TranslationRouteInspection {
  attempts: ProviderAttemptTrace[];
  decision?: TranslationRouteDecision;
}

interface ProviderCandidateEvaluation {
  providerId: TranslationProviderId;
  enabled: boolean;
  context: TranslationProviderContext;
  status: TranslationProviderStatus;
  pairSupport: ProviderPairSupportResult;
  resolvedTransport: TranslationProviderStatus["transport"];
  policyAllowed: boolean;
  policyReasonCode?: TranslationRouteAttemptReasonCode;
  policyReason?: string;
}

export interface NativeFirstRouteDecision {
  providerId: "native-site-switch";
  reason: string;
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

function hasExplicitRemotePriority(priority: readonly TranslationProviderId[]): boolean {
  const firstRemoteIndex = priority.findIndex((providerId) => {
    const provider = getTranslationProviderById(providerId);
    return provider?.kind === "remote-service";
  });
  if (firstRemoteIndex === -1) {
    return false;
  }

  return priority.slice(firstRemoteIndex + 1).some((providerId) => {
    const provider = getTranslationProviderById(providerId);
    return provider ? provider.kind !== "remote-service" : false;
  });
}

export async function buildProviderPriority(
  settings: ExtensionSettings,
  currentMode: "lite" | "enhanced",
): Promise<TranslationProviderId[]> {
  let priority = dedupeProviderIds([
    ...getEnabledProviderPriorityOrder(settings),
    ...DEFAULT_PROVIDER_PRIORITY,
  ]);
  const preserveRemotePriority = hasExplicitRemotePriority(priority);

  priority = moveToFront(priority, settings.preferredFallbackProvider);

  if (settings.preferOllama && !preserveRemotePriority) {
    priority = moveToFront(priority, "ollama");
  }

  if (settings.preferOfflineFallback && !preserveRemotePriority) {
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

export function resolveNativeFirstRoute(
  capability: SiteLanguageCapability | null | undefined,
  targetLanguage: string,
  settings: Pick<ExtensionSettings, "nativeFirst">,
): NativeFirstRouteDecision | null {
  if (!settings.nativeFirst || !capability) {
    return null;
  }

  const matchedLanguage = matchLocaleLoose(
    targetLanguage,
    capability.supportedLanguages.map((option) => option.code),
  );
  if (!matchedLanguage) {
    return null;
  }

  const matchedOption = capability.supportedLanguages.find(
    (option) => option.code === matchedLanguage && option.available,
  );
  if (!matchedOption) {
    return null;
  }

  return {
    providerId: "native-site-switch",
    reason: `Selected native-site-switch because the current page advertises ${matchedOption.code} as an available language target.`,
  };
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
  setupRequiredReason?: string,
): string {
  if (!evaluation.enabled) {
    return `${evaluation.status.label} is disabled in settings.`;
  }

  if (!evaluation.policyAllowed) {
    return evaluation.policyReason ?? `${evaluation.status.label} is blocked by routing policy.`;
  }

  if (setupRequiredReason) {
    return setupRequiredReason;
  }

  if (!evaluation.status.available) {
    return `${evaluation.status.label} is not ready: ${evaluation.status.detail}`;
  }

  if (!evaluation.pairSupport.supported) {
    return evaluation.pairSupport.reason;
  }

  return `${evaluation.status.label} is selected for ${currentMode} mode.`;
}

function hasConfiguredProviderValue(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

function getSetupRequiredReason(
  evaluation: Pick<ProviderCandidateEvaluation, "providerId" | "enabled" | "context" | "status">,
): string | undefined {
  if (!evaluation.enabled) {
    return undefined;
  }

  const baseUrlConfigured = hasConfiguredProviderValue(evaluation.context.baseUrl);
  const modelConfigured = hasConfiguredProviderValue(evaluation.context.model);

  if (
    (evaluation.providerId === "gateway" || evaluation.providerId === "lmstudio") &&
    (!baseUrlConfigured || !modelConfigured)
  ) {
    return (
      evaluation.status.detail ||
      (evaluation.providerId === "gateway"
        ? "Configure a gateway base URL and model before enabling remote fallback."
        : "Set the LM Studio endpoint and model before using the local server fallback.")
    );
  }

  return undefined;
}

function getSelectionReason(
  providerId: TranslationProviderId,
  settings: ExtensionSettings,
  priority: readonly TranslationProviderId[],
): string {
  const provider = getTranslationProviderById(providerId);
  const label = getTranslationProviderSelectionLabel(providerId) ?? providerId;
  const rankedHighest = priority[0] === providerId;
  const explicitlyPreferred =
    settings.preferredFallbackProvider === providerId || settings.providerPriorityOrder[0] === providerId;

  if (providerId === "wasm-nmt") {
    return "Selected WASM NMT because an offline deterministic fallback is available.";
  }

  if (providerId === "ollama") {
    return "Selected Ollama because the local provider is reachable and ranked highest.";
  }

  if (providerId === "webllm") {
    return "Selected WebLLM because it is ready and allowed by the current startup mode and translation policy.";
  }

  if (providerId === "gateway") {
    return rankedHighest && explicitlyPreferred
      ? `Selected ${label} because it is ready and ranked highest in your configured fallback priority.`
      : `Selected ${label} because earlier providers were skipped and it is the first ready provider remaining in your fallback priority.`;
  }

  if (providerId === "lmstudio") {
    return rankedHighest && explicitlyPreferred
      ? `Selected ${label} because it is ready and ranked highest in your configured fallback priority.`
      : `Selected ${label} because it is the first ready provider remaining in the local-first fallback order.`;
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
  transport: TranslationProviderStatus["transport"];
  reasonCode?: TranslationRouteAttemptReasonCode;
  reason?: string;
} {
  if (providerId === "webllm") {
    if (context.currentMode === "lite") {
      return {
        allowed: false,
        transport: "browser-direct",
        reasonCode: "blocked-by-mode",
        reason: "WebLLM translation is blocked in lite mode.",
      };
    }

    if (context.allowBrowserRuntimeTranslation === false) {
      return {
        allowed: false,
        transport: "browser-direct",
        reasonCode: "blocked-by-policy",
        reason: "WebLLM translation is blocked by the current translation task policy.",
      };
    }
  }

  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    return {
      allowed: true,
      transport: context.transport ?? "local-runtime",
    };
  }

  const transportPolicy = resolveAnylangTransportPolicy({
    meta: provider.meta,
    context,
  });
  if (!transportPolicy.allowed) {
    return {
      allowed: false,
      transport: transportPolicy.transport,
      reasonCode: transportPolicy.reasonCode,
      reason: transportPolicy.reason,
    };
  }

  return {
    allowed: true,
    transport: transportPolicy.transport,
  };
}

async function evaluateProviderCandidate(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  settings: ExtensionSettings,
  providerContext: TranslationProviderContext,
): Promise<ProviderCandidateEvaluation> {
  const enabled = getTranslationProviderEnabled(providerId, settings);
  const evaluationContext = buildProviderScopedTranslationProviderContext(settings, providerId, {
    ...providerContext,
    enabled,
  });
  const [status, pairSupport] = await Promise.all([
    getManagedTranslationProviderStatus(providerId, settings, evaluationContext),
    getPairSupport(providerId, input.sourceLanguage, input.targetLanguage, evaluationContext),
  ]);
  const policy = evaluateProviderPolicy(providerId, evaluationContext);
  const resolvedContext = {
    ...evaluationContext,
    transport: policy.transport,
  };

  return {
    providerId,
    enabled,
    context: resolvedContext,
    status,
    pairSupport,
    resolvedTransport: policy.transport,
    policyAllowed: policy.allowed,
    policyReasonCode: policy.reasonCode,
    policyReason: policy.reason,
  };
}

export async function inspectTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteInspection> {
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
    const setupRequiredReason = getSetupRequiredReason(evaluation);

    attempts.push({
      providerId,
      transport: evaluation.resolvedTransport,
      state: evaluation.status.state,
      available: evaluation.status.available,
      pairSupported: evaluation.pairSupport.supported,
      reasonCode: !evaluation.enabled
        ? "disabled"
        : !evaluation.policyAllowed
          ? (evaluation.policyReasonCode ?? "blocked-by-policy")
          : setupRequiredReason
            ? "setup-required"
          : !evaluation.status.available
            ? "not-ready"
            : !evaluation.pairSupport.supported
              ? "pair-unsupported"
              : "selected",
      stage: "route",
      reason: getAttemptReason(evaluation, currentMode, setupRequiredReason),
    });

    if (
      evaluation.enabled &&
      evaluation.policyAllowed &&
      !setupRequiredReason &&
      evaluation.status.available &&
      evaluation.pairSupport.supported
    ) {
      const reason = getSelectionReason(providerId, settings, priority);
      recordProviderSelection(providerId, reason);
      return {
        attempts,
        decision: {
          providerId,
          providerContext: evaluation.context,
          attempts,
          reason,
        },
      };
    }
  }

  return {
    attempts,
  };
}

export async function resolveTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteDecision> {
  const inspection = await inspectTranslationProviderRoute(input, context);
  if (inspection.decision) {
    return inspection.decision;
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
