import { getSettings } from "~/lib/domains/settings/store";
import { getExtensionState } from "~/lib/platform/storage/state";
import { recordProviderSelection } from "~/lib/support/shared/metrics";
import { createLogger } from "~/lib/support/shared/logger";
import {
  buildProviderScopedTranslationProviderContext,
  buildTranslationProviderContext,
  getManagedTranslationProviderStatus,
  getTranslationProviderEnabled,
} from "~/lib/domains/translation/provider-status";
import { getTranslationSettings } from "~/lib/domains/translation/settings-store";
import type {
  TranslationProviderContext,
  TranslationProviderId,
} from "~/lib/domains/translation/providers/base";
import type { TranslationRequest } from "~/lib/domains/translation/types";
import {
  readProviderCandidateEvaluationCache,
  writeProviderCandidateEvaluationCache,
} from "~/lib/domains/translation/route-cache";
import {
  evaluateProviderPolicy,
  getPairSupport,
  getProviderAttemptReasonCode,
  getSelectedProviderAttemptReason,
  isProviderReadyForRoute,
  resolveProviderSetupRequirement,
  type ProviderCandidateEvaluation,
} from "~/lib/domains/translation/route-policy";
import type {
  ProviderAttemptTrace,
  TranslationRouteInspection,
  TranslationRouterContext,
  TranslationRouterSettings,
} from "~/lib/domains/translation/router-types";

const logger = createLogger("translation-router");

export async function resolveCurrentMode(
  settings: Pick<TranslationRouterSettings, "startupMode">,
): Promise<"lite" | "enhanced"> {
  const extensionState = await getExtensionState();
  if (extensionState.lightweightMode || settings.startupMode === "lite") {
    return "lite";
  }

  return "enhanced";
}

export async function buildResolvedProviderContext(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<{
  settings: TranslationRouterSettings;
  currentMode: "lite" | "enhanced";
  providerContext: TranslationProviderContext;
}> {
  const settings =
    context?.settings ??
    ({
      ...(await getSettings()),
      ...(await getTranslationSettings()),
    } satisfies TranslationRouterSettings);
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
  settings: TranslationRouterSettings,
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

export async function inspectProviderRouteById(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  settings: TranslationRouterSettings,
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
