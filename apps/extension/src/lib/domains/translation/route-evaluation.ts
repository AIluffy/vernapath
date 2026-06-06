import { getSettings } from "~/lib/domains/settings/store";
import { areLocalesEquivalent } from "~/lib/domains/language/normalization/locale-matcher";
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
import { getTranslationProviderById } from "~/lib/domains/translation/providers/registry";
import type {
  ProviderPairSupportResult,
  TranslationProviderContext,
  TranslationProviderId,
  TranslationProviderStatus,
} from "~/lib/domains/translation/providers/registry";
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

function resolveExplicitSourceLanguage(
  requestSourceLanguage: string | undefined,
  contextSourceLanguage: string | undefined,
): string | undefined {
  const normalizedRequestSourceLanguage = requestSourceLanguage?.trim();
  if (normalizedRequestSourceLanguage && normalizedRequestSourceLanguage !== "auto") {
    return normalizedRequestSourceLanguage;
  }

  const normalizedContextSourceLanguage = contextSourceLanguage?.trim();
  if (normalizedContextSourceLanguage && normalizedContextSourceLanguage !== "auto") {
    return normalizedContextSourceLanguage;
  }

  return normalizedRequestSourceLanguage;
}

function getPairSupportFromStatus(
  status: TranslationProviderStatus,
  input: TranslationRequest,
): ProviderPairSupportResult | null {
  if (status.kind !== "wasm-runtime" || !status.supportedLanguagePairs) {
    return null;
  }

  const sourceLanguage = input.sourceLanguage?.trim() || "auto";
  const supported = status.supportedLanguagePairs.some(
    (pair) =>
      areLocalesEquivalent(pair.target, input.targetLanguage) &&
      (sourceLanguage === "auto" || areLocalesEquivalent(pair.source, sourceLanguage)),
  );

  return {
    supported,
    reason: supported
      ? `${status.label} supports this language pair according to its offscreen runtime status.`
      : `${status.label} does not list ${sourceLanguage} -> ${input.targetLanguage} in its offscreen runtime status.`,
  };
}

function createPolicyBlockedProviderEvaluation(
  providerId: TranslationProviderId,
  enabled: boolean,
  context: TranslationProviderContext,
  policy: {
    allowed: boolean;
    transport: TranslationProviderStatus["transport"];
    reasonCode?: ProviderCandidateEvaluation["policyReasonCode"];
    reason?: string;
  },
): ProviderCandidateEvaluation | null {
  if (policy.allowed) {
    return null;
  }

  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    return null;
  }

  const reason =
    policy.reason ?? `${provider.meta.label} is blocked by the current translation policy.`;

  return {
    providerId,
    enabled,
    context: {
      ...context,
      transport: policy.transport,
    },
    status: {
      id: provider.id,
      kind: provider.kind,
      label: provider.meta.label,
      description: provider.meta.description,
      transport: policy.transport,
      state: "disabled",
      available: false,
      detail: reason,
      checkedAt: new Date().toISOString(),
      supportedLanguagePairs: provider.meta.supportedLanguagePairs,
      setupRequirements: provider.meta.setupRequirements,
      capabilities: provider.meta.capabilities,
    },
    pairSupport: {
      supported: false,
      reason,
    },
    resolvedTransport: policy.transport,
    policyAllowed: false,
    policyReasonCode: policy.reasonCode,
    policyReason: reason,
  };
}

async function resolveCurrentMode(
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
  const sourceLanguage = resolveExplicitSourceLanguage(
    input.sourceLanguage,
    context?.sourceLanguage,
  );
  const providerContext = buildTranslationProviderContext(settings, {
    ...context,
    sourceLanguage,
    targetLanguage: input.targetLanguage,
    currentMode,
    eagerLifecycle: false,
    translationTask: context?.translationTask ?? "page-fallback",
    autoFallback: settings.autoFallback,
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

  const policy = evaluateProviderPolicy(providerId, evaluationContext);
  const policyBlockedEvaluation = createPolicyBlockedProviderEvaluation(
    providerId,
    enabled,
    evaluationContext,
    policy,
  );
  if (policyBlockedEvaluation) {
    logger.info("Provider candidate blocked before status check", {
      providerId,
      policyReason: policyBlockedEvaluation.policyReason,
    });
    writeProviderCandidateEvaluationCache(
      providerId,
      input,
      evaluationContext,
      policyBlockedEvaluation,
    );
    return policyBlockedEvaluation;
  }

  const status = await getManagedTranslationProviderStatus(providerId, settings, evaluationContext);
  const effectiveInput: TranslationRequest = {
    ...input,
    sourceLanguage: evaluationContext.sourceLanguage ?? input.sourceLanguage,
  };
  const pairSupport =
    getPairSupportFromStatus(status, effectiveInput) ??
    (await getPairSupport(
      providerId,
      effectiveInput.sourceLanguage,
      input.targetLanguage,
      evaluationContext,
    ));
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
    reason: getSelectedProviderAttemptReason(evaluation, setupRequiredReason),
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
