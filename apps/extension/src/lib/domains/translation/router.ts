import {
  getResolvedRuntimePolicy,
  getSettings,
  type ExtensionSettings,
} from "~/lib/domains/settings/store";
import { resolveRuntimePolicy } from "~/lib/domains/settings/index";
import { getExtensionState } from "~/lib/platform/storage/state";
import { recordProviderSelection } from "~/lib/support/shared/metrics";
import { createLogger } from "~/lib/support/shared/logger";
import {
  buildProviderScopedTranslationProviderContext,
  buildTranslationProviderContext,
  getManagedTranslationProviderStatus,
  getPassiveTranslationProviderStatus,
  getTranslationProviderEnabled,
} from "~/lib/domains/translation/provider-status";
import {
  type TranslationProviderContext,
  type TranslationProviderId,
  type TranslationProviderStatus,
  type TranslationRouteAttemptReasonCode,
} from "~/lib/domains/translation/providers/base";
import type { TranslationRequest } from "~/lib/domains/translation/types";
import {
  readProviderCandidateEvaluationCache,
  writeProviderCandidateEvaluationCache,
} from "~/lib/domains/translation/route-cache";
import {
  createRouteFailureMessage,
  evaluateProviderPolicy,
  getAutoFallbackSelectionReason,
  getPairSupport,
  getProviderAttemptReasonCode,
  getSelectedProviderAttemptReason,
  getStrictSelectionReason,
  isProviderReadyForRoute,
  resolveAutoFallbackProviderIds,
  resolveProviderSetupRequirement,
  resolveSelectedFallbackProvider,
  type ProviderCandidateEvaluation,
} from "~/lib/domains/translation/route-policy";
export { clearTranslationRouteInspectionCache } from "~/lib/domains/translation/route-cache";
export {
  resolveNativeFirstRoute,
  resolveSelectedFallbackProvider,
} from "~/lib/domains/translation/route-policy";
export type { NativeFirstRouteDecision } from "~/lib/domains/translation/route-policy";

const logger = createLogger("translation-router");

export interface TranslationRouterContext extends TranslationProviderContext {
  settings?: ExtensionSettings;
  excludedProviderIds?: TranslationProviderId[];
  allowedProviderIds?: TranslationProviderId[];
}

export interface ProviderAttemptTrace {
  providerId: TranslationProviderId;
  modelRef?: string;
  providerVariant?: string;
  transport?: TranslationProviderStatus["transport"];
  state: string;
  available: boolean;
  pairSupported: boolean;
  reasonCode?: TranslationRouteAttemptReasonCode;
  stage?: "route" | "fallback";
  reason: string;
}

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

async function resolveCurrentMode(settings: ExtensionSettings): Promise<"lite" | "enhanced"> {
  const extensionState = await getExtensionState();
  const policy = resolveRuntimePolicy(settings);
  if (extensionState.lightweightMode || policy.providerRuntime.startupMode === "lite") {
    return "lite";
  }

  return "enhanced";
}

async function buildResolvedProviderContext(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<{
  settings: ExtensionSettings;
  currentMode: "lite" | "enhanced";
  providerContext: TranslationProviderContext;
}> {
  const settings = context?.settings ?? (await getSettings());
  const currentMode = context?.currentMode ?? (await resolveCurrentMode(settings));
  const providerContext = buildTranslationProviderContext(settings, {
    ...context,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    currentMode,
    eagerLifecycle: false,
    translationTask: context?.translationTask ?? "page-fallback",
    allowBrowserRuntimeTranslation: context?.allowBrowserRuntimeTranslation ?? true,
  });

  return {
    settings,
    currentMode,
    providerContext,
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
  const cached = readProviderCandidateEvaluationCache(providerId, input, evaluationContext);
  if (cached) {
    return cached;
  }

  logger.info("Evaluating provider candidate", {
    providerId,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    enabled,
    configuredModel: evaluationContext.model || "(none)",
    baseUrl: evaluationContext.baseUrl,
  });

  const [status, pairSupport] = await Promise.all([
    getManagedTranslationProviderStatus(providerId, settings, evaluationContext),
    getPairSupport(providerId, input.sourceLanguage, input.targetLanguage, evaluationContext),
  ]);
  const policy = evaluateProviderPolicy(providerId, evaluationContext);
  const resolvedContext = {
    ...evaluationContext,
    transport: policy.transport,
    model: evaluationContext.model || status.modelId,
  };

  logger.info("Provider candidate evaluated", {
    providerId,
    state: status.state,
    available: status.available,
    modelId: resolvedContext.model || "(none)",
    pairSupported: pairSupport.supported,
    policyAllowed: policy.allowed,
    policyReason: policy.reason,
  });

  const evaluation: ProviderCandidateEvaluation = {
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
  writeProviderCandidateEvaluationCache(providerId, input, evaluationContext, evaluation);

  return evaluation;
}

async function inspectProviderRouteById(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  settings: ExtensionSettings,
  currentMode: "lite" | "enhanced",
  providerContext: TranslationProviderContext,
  routeMode: "strict-selected-provider" | "auto-fallback",
  selectionReason: string,
): Promise<TranslationRouteInspection> {
  const evaluation = await evaluateProviderCandidate(providerId, input, settings, providerContext);
  const setupRequirement = resolveProviderSetupRequirement(evaluation);
  if (setupRequirement) {
    logger.info("Provider blocked by setup requirements", {
      providerId: evaluation.providerId,
      missingRequirements: setupRequirement.missingRequirements,
      baseUrl: setupRequirement.baseUrl,
      model: setupRequirement.model,
    });
  }
  const setupRequiredReason = setupRequirement?.reason;
  const routeReady = isProviderReadyForRoute(evaluation);
  const reasonCode = getProviderAttemptReasonCode(evaluation, setupRequiredReason, routeReady);
  const attempt: ProviderAttemptTrace = {
    providerId,
    transport: evaluation.resolvedTransport,
    state: evaluation.status.state,
    available: evaluation.status.available,
    pairSupported: evaluation.pairSupport.supported,
    reasonCode,
    stage: "route",
    reason: getSelectedProviderAttemptReason(evaluation, routeMode, setupRequiredReason),
  };

  if (
    !evaluation.enabled ||
    !evaluation.policyAllowed ||
    setupRequiredReason ||
    !routeReady ||
    !evaluation.pairSupport.supported
  ) {
    logger.info("Provider route rejected", {
      providerId,
      reasonCode: attempt.reasonCode,
      reason: attempt.reason,
      state: evaluation.status.state,
      available: evaluation.status.available,
      detail: evaluation.status.detail,
    });
    return {
      attempts: [attempt],
    };
  }

  logger.info("Provider route selected", {
    providerId,
    transport: evaluation.resolvedTransport,
    model: evaluation.context.model,
    baseUrl: evaluation.context.baseUrl,
  });
  recordProviderSelection(providerId, selectionReason);
  return {
    attempts: [attempt],
    decision: {
      providerId,
      providerContext: evaluation.context,
      attempts: [attempt],
      reason: selectionReason,
    },
  };
}

export async function inspectTranslationProviderCandidate(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteInspection> {
  const { settings, currentMode, providerContext } = await buildResolvedProviderContext(
    input,
    context,
  );

  return inspectProviderRouteById(
    providerId,
    input,
    settings,
    currentMode,
    providerContext,
    "strict-selected-provider",
    getStrictSelectionReason(providerId, settings),
  );
}

export async function inspectTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteInspection> {
  const { settings, currentMode, providerContext } = await buildResolvedProviderContext(
    input,
    context,
  );
  const selectedProviderId = resolveSelectedFallbackProvider(settings, context);
  if (!selectedProviderId) {
    return {
      attempts: [],
    };
  }

  return inspectProviderRouteById(
    selectedProviderId,
    input,
    settings,
    currentMode,
    providerContext,
    "strict-selected-provider",
    getStrictSelectionReason(selectedProviderId, settings),
  );
}

export async function inspectAutoFallbackTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteInspection> {
  const { settings, currentMode, providerContext } = await buildResolvedProviderContext(
    input,
    context,
  );
  const providerIds = resolveAutoFallbackProviderIds(settings, context);
  const attempts: ProviderAttemptTrace[] = [];

  for (const providerId of providerIds) {
    const inspection = await inspectProviderRouteById(
      providerId,
      input,
      settings,
      currentMode,
      providerContext,
      "auto-fallback",
      getAutoFallbackSelectionReason(providerId),
    );
    attempts.push(...inspection.attempts);
    if (inspection.decision) {
      return {
        attempts,
        decision: {
          ...inspection.decision,
          attempts,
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
    createRouteFailureMessage(
      "The selected fallback provider is not ready or compatible with the requested language pair.",
      inspection,
    ),
  );
}

export async function resolveAutoFallbackTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteDecision> {
  const inspection = await inspectAutoFallbackTranslationProviderRoute(input, context);
  if (inspection.decision) {
    return inspection.decision;
  }

  throw new Error(
    createRouteFailureMessage(
      "No provider in the explicit auto-fallback route is ready or compatible with the requested language pair.",
      inspection,
    ),
  );
}

export async function getFallbackProvider(
  context?: TranslationRouterContext,
): Promise<TranslationProviderId> {
  const settings = context?.settings ?? (await getSettings());
  const policy = context?.settings
    ? resolveRuntimePolicy(settings)
    : await getResolvedRuntimePolicy();
  const resolver =
    policy.translation.fallbackMode === "auto-fallback"
      ? resolveAutoFallbackTranslationProviderRoute
      : resolveTranslationProviderRoute;

  return (
    await resolver(
      {
        sourceLanguage: context?.sourceLanguage,
        targetLanguage: context?.targetLanguage ?? "en",
      },
      {
        ...context,
        settings,
      },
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
  const policy = context?.settings
    ? resolveRuntimePolicy(settings)
    : await getResolvedRuntimePolicy();
  const { currentMode, providerContext } = await buildResolvedProviderContext(
    {
      sourceLanguage: context?.sourceLanguage,
      targetLanguage: context?.targetLanguage ?? "en",
    },
    {
      ...context,
      settings,
    },
  );
  const providerIds =
    policy.translation.fallbackMode === "auto-fallback"
      ? resolveAutoFallbackProviderIds(settings, context)
      : resolveSelectedFallbackProvider(settings, context)
        ? [resolveSelectedFallbackProvider(settings, context)!]
        : [];

  const statusResults = await Promise.allSettled(
    providerIds.map(async (providerId) => {
      const status = await getPassiveTranslationProviderStatus(providerId, settings, {
        ...providerContext,
        currentMode,
        enabled: getTranslationProviderEnabled(providerId, settings),
      });
      return {
        providerId,
        available: status.available,
      };
    }),
  );

  return statusResults.map((result, index) => {
    const providerId = providerIds[index]!;
    if (result.status === "fulfilled") {
      return result.value;
    }

    logger.warn("Fallback provider status check failed", {
      providerId,
      error: result.reason instanceof Error ? result.reason.message : String(result.reason),
    });

    return {
      providerId,
      available: false,
    };
  });
}

export async function getTranslationProvider(
  context?: TranslationRouterContext,
): Promise<TranslationProviderId> {
  return getFallbackProvider(context);
}
