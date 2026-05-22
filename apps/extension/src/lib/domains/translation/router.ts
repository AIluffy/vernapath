import { matchLocaleLoose } from "~/lib/domains/language/normalization/locale-matcher";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import {
  getResolvedRuntimePolicy,
  getSettings,
  type ExtensionSettings,
} from "~/lib/platform/storage/settings";
import { DEFAULT_SETTINGS } from "~/lib/platform/storage/settings";
import { resolveRuntimePolicy } from "~/lib/domains/settings/index";
import { getExtensionState } from "~/lib/platform/storage/state";
import { recordProviderSelection } from "~/lib/support/shared/metrics";
import { createLogger } from "~/lib/support/shared/logger";
import { inferTranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
import {
  buildProviderScopedTranslationProviderContext,
  buildTranslationProviderContext,
  getManagedTranslationProviderStatus,
  getPassiveTranslationProviderStatus,
  getTranslationProviderEnabled,
} from "~/lib/domains/translation/provider-status";
import { resolveAnylangTransportPolicy } from "~/lib/domains/translation/providers/anylang/transport-policy";
import {
  getTranslationProviderById,
  getTranslationProviderSelectionLabel,
  type ProviderPairSupportResult,
  type TranslationProviderContext,
  type TranslationProviderId,
  type TranslationProviderStatus,
  type TranslationRouteAttemptReasonCode,
} from "~/lib/domains/translation/providers/base";
import type { TranslationRequest } from "~/lib/domains/translation/types";

const logger = createLogger("translation-router");
const PROVIDER_INSPECTION_CACHE_TTL_MS = 2_000;
const providerInspectionCache = new Map<
  string,
  { createdAt: number; evaluation: ProviderCandidateEvaluation }
>();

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

export interface NativeFirstRouteDecision {
  providerId: "native-site-switch";
  reason: string;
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

const DEFAULT_ROUTER_POLICY_SETTINGS = DEFAULT_SETTINGS;

function cloneProviderCandidateEvaluation(
  evaluation: ProviderCandidateEvaluation,
): ProviderCandidateEvaluation {
  return {
    ...evaluation,
    context: { ...evaluation.context },
    status: { ...evaluation.status },
    pairSupport: { ...evaluation.pairSupport },
  };
}

function getProviderAttemptReasonCode(
  evaluation: ProviderCandidateEvaluation,
  setupRequiredReason: string | undefined,
  routeReady: boolean,
): TranslationRouteAttemptReasonCode {
  if (!evaluation.enabled) {
    return "disabled";
  }

  if (!evaluation.policyAllowed) {
    return evaluation.policyReasonCode ?? "blocked-by-policy";
  }

  if (setupRequiredReason) {
    return "setup-required";
  }

  if (!routeReady) {
    return "not-ready";
  }

  if (!evaluation.pairSupport.supported) {
    return "pair-unsupported";
  }

  return "selected";
}

function createProviderInspectionCacheKey(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  context: TranslationProviderContext,
): string {
  return [
    providerId,
    input.sourceLanguage ?? "auto",
    input.targetLanguage,
    context.transport ?? "",
    context.baseUrl ?? "",
    context.model ?? "",
    context.registryUrl ?? "",
    String(context.enabled),
    context.currentMode ?? "",
    context.translationTask ?? "",
    String(context.allowBrowserRuntimeTranslation),
  ].join("::");
}

export function clearTranslationRouteInspectionCache(): void {
  providerInspectionCache.clear();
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

export function resolveNativeFirstRoute(
  capability: SiteLanguageCapability | null | undefined,
  targetLanguage: string,
  settings: Pick<ExtensionSettings, "nativeFirst">,
): NativeFirstRouteDecision | null {
  const nativeLanguagePolicy = resolveRuntimePolicy({
    ...DEFAULT_ROUTER_POLICY_SETTINGS,
    ...settings,
  }).nativeLanguage;
  if (!nativeLanguagePolicy.nativeFirst || !capability) {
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

export function resolveSelectedFallbackProvider(
  settings: Pick<ExtensionSettings, "fallbackTranslation">,
  context?: Pick<TranslationRouterContext, "excludedProviderIds" | "allowedProviderIds">,
): TranslationProviderId | null {
  const providerId = resolveRuntimePolicy({
    ...DEFAULT_ROUTER_POLICY_SETTINGS,
    ...settings,
  }).translation.selectedProviderId;
  const allowedProviderIds = context?.allowedProviderIds;
  const excludedProviderIds = context?.excludedProviderIds ?? [];

  if (excludedProviderIds.includes(providerId)) {
    return null;
  }

  if (!allowedProviderIds) {
    return providerId;
  }

  if (allowedProviderIds.includes(providerId)) {
    return providerId;
  }

  if (allowedProviderIds.length === 1 && !excludedProviderIds.includes(allowedProviderIds[0]!)) {
    return allowedProviderIds[0]!;
  }

  return null;
}

function resolveAutoFallbackProviderIds(
  settings: ExtensionSettings,
  context?: Pick<TranslationRouterContext, "excludedProviderIds" | "allowedProviderIds">,
): TranslationProviderId[] {
  const policy = resolveRuntimePolicy(settings);
  return policy.translation.providerPriority.filter(
    (providerId) =>
      !context?.excludedProviderIds?.includes(providerId) &&
      (!context?.allowedProviderIds || context.allowedProviderIds.includes(providerId)),
  );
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
    reason: `${provider.meta.label} is treated as broadly capable when the provider is ready.`,
  };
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

  const provider = getTranslationProviderById(evaluation.providerId);
  const definition = provider ? inferTranslationProviderDefinition(provider) : undefined;

  if (
    (definition?.capabilities?.requiresConfiguredBaseUrl && !baseUrlConfigured) ||
    (definition?.capabilities?.requiresConfiguredModel && !modelConfigured)
  ) {
    const missingRequirements = [
      definition?.capabilities?.requiresConfiguredBaseUrl && !baseUrlConfigured
        ? "base URL"
        : undefined,
      definition?.capabilities?.requiresConfiguredModel && !modelConfigured ? "model" : undefined,
    ]
      .filter(Boolean)
      .join(" and ");

    const reason =
      evaluation.status.detail ||
      `Configure ${missingRequirements} before using the selected fallback provider.`;

    logger.info("Provider blocked by setup requirements", {
      providerId: evaluation.providerId,
      missingRequirements,
      baseUrl: evaluation.context.baseUrl || "(empty)",
      model: evaluation.context.model || "(empty)",
    });

    return reason;
  }

  return undefined;
}

function getSelectedProviderAttemptReason(
  evaluation: ProviderCandidateEvaluation,
  routeMode: "strict-selected-provider" | "auto-fallback",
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

  if (canRouteWithOnDemandLoad(evaluation)) {
    return routeMode === "strict-selected-provider"
      ? `${evaluation.status.label} is the selected fallback provider and can download the supported language pair on demand.`
      : `${evaluation.status.label} can download the supported language pair on demand in explicit auto-fallback routing.`;
  }

  if (!evaluation.status.available) {
    return `${evaluation.status.label} is not ready: ${evaluation.status.detail}`;
  }

  if (!evaluation.pairSupport.supported) {
    return evaluation.pairSupport.reason;
  }

  return routeMode === "strict-selected-provider"
    ? `${evaluation.status.label} is the selected fallback provider and is ready for this request.`
    : `${evaluation.status.label} is ready for explicit auto-fallback routing.`;
}

function canRouteWithOnDemandLoad(evaluation: ProviderCandidateEvaluation): boolean {
  return (
    evaluation.status.kind === "wasm-runtime" &&
    evaluation.status.state === "download-required" &&
    evaluation.pairSupport.supported
  );
}

function isProviderReadyForRoute(evaluation: ProviderCandidateEvaluation): boolean {
  return evaluation.status.available || canRouteWithOnDemandLoad(evaluation);
}

function getStrictSelectionReason(
  providerId: TranslationProviderId,
  settings: Pick<ExtensionSettings, "fallbackTranslation">,
): string {
  const label = getTranslationProviderSelectionLabel(providerId) ?? providerId;
  const selectedProviderId = resolveRuntimePolicy({
    ...DEFAULT_ROUTER_POLICY_SETTINGS,
    ...settings,
  }).translation.selectedProviderId;

  return selectedProviderId === providerId
    ? `Selected ${label} because it is the configured fallback provider. Strict selected-provider routing does not inspect any other provider.`
    : `Selected ${label} because strict selected-provider routing was scoped directly to this provider.`;
}

function getAutoFallbackSelectionReason(providerId: TranslationProviderId): string {
  const label = getTranslationProviderSelectionLabel(providerId) ?? providerId;
  return `Selected ${label} because it is the first ready provider in explicit auto-fallback mode.`;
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
  const provider = getTranslationProviderById(providerId);

  if (provider?.kind === "browser-runtime") {
    if (context.allowBrowserRuntimeTranslation === false) {
      return {
        allowed: false,
        transport: context.transport ?? provider.meta.transport,
        reasonCode: "blocked-by-policy",
        reason: `${provider.meta.label} translation is blocked by the current translation task policy.`,
      };
    }
  }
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
  const cacheKey = createProviderInspectionCacheKey(providerId, input, evaluationContext);
  const cached = providerInspectionCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt <= PROVIDER_INSPECTION_CACHE_TTL_MS) {
    return cloneProviderCandidateEvaluation(cached.evaluation);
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
  providerInspectionCache.set(cacheKey, {
    createdAt: Date.now(),
    evaluation: cloneProviderCandidateEvaluation(evaluation),
  });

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
  const setupRequiredReason = getSetupRequiredReason(evaluation);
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

function createRouteFailureMessage(
  summary: string,
  inspection: TranslationRouteInspection,
): string {
  const attemptReasons = inspection.attempts
    .map((attempt) => attempt.reason.trim())
    .filter((reason, index, reasons) => reason && reasons.indexOf(reason) === index);

  if (attemptReasons.length === 0) {
    return summary;
  }

  return `${summary} ${attemptReasons.join(" ")}`;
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

  return Promise.all(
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
}

export async function getTranslationProvider(
  context?: TranslationRouterContext,
): Promise<TranslationProviderId> {
  return getFallbackProvider(context);
}
