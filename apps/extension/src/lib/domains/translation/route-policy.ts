import { matchLocaleLoose } from "~/lib/domains/language/normalization/locale-matcher";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import { resolveRuntimePolicy } from "~/lib/domains/settings/index";
import { inferTranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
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
import { DEFAULT_SETTINGS, type ExtensionSettings } from "~/lib/platform/storage/settings";

const DEFAULT_ROUTER_POLICY_SETTINGS = DEFAULT_SETTINGS;

export interface NativeFirstRouteDecision {
  providerId: "native-site-switch";
  reason: string;
}

export interface ProviderCandidateEvaluation {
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

export interface ProviderSetupRequirement {
  reason: string;
  missingRequirements: string;
  baseUrl: string;
  model: string;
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
  context?: {
    excludedProviderIds?: TranslationProviderId[];
    allowedProviderIds?: TranslationProviderId[];
  },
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

export function resolveAutoFallbackProviderIds(
  settings: ExtensionSettings,
  context?: {
    excludedProviderIds?: TranslationProviderId[];
    allowedProviderIds?: TranslationProviderId[];
  },
): TranslationProviderId[] {
  const policy = resolveRuntimePolicy(settings);
  return policy.translation.providerPriority.filter(
    (providerId) =>
      !context?.excludedProviderIds?.includes(providerId) &&
      (!context?.allowedProviderIds || context.allowedProviderIds.includes(providerId)),
  );
}

export async function getPairSupport(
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

export function resolveProviderSetupRequirement(
  evaluation: Pick<ProviderCandidateEvaluation, "providerId" | "enabled" | "context" | "status">,
): ProviderSetupRequirement | null {
  if (!evaluation.enabled) {
    return null;
  }

  const baseUrlConfigured = hasConfiguredProviderValue(evaluation.context.baseUrl);
  const modelConfigured = hasConfiguredProviderValue(evaluation.context.model);

  const provider = getTranslationProviderById(evaluation.providerId);
  const definition = provider ? inferTranslationProviderDefinition(provider) : undefined;

  if (
    !(
      (definition?.capabilities?.requiresConfiguredBaseUrl && !baseUrlConfigured) ||
      (definition?.capabilities?.requiresConfiguredModel && !modelConfigured)
    )
  ) {
    return null;
  }

  const missingRequirements = [
    definition?.capabilities?.requiresConfiguredBaseUrl && !baseUrlConfigured
      ? "base URL"
      : undefined,
    definition?.capabilities?.requiresConfiguredModel && !modelConfigured ? "model" : undefined,
  ]
    .filter(Boolean)
    .join(" and ");

  return {
    reason:
      evaluation.status.detail ||
      `Configure ${missingRequirements} before using the selected fallback provider.`,
    missingRequirements,
    baseUrl: evaluation.context.baseUrl || "(empty)",
    model: evaluation.context.model || "(empty)",
  };
}

export function getProviderAttemptReasonCode(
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

export function canRouteWithOnDemandLoad(evaluation: ProviderCandidateEvaluation): boolean {
  return (
    evaluation.status.kind === "wasm-runtime" &&
    evaluation.status.state === "download-required" &&
    evaluation.pairSupport.supported
  );
}

export function isProviderReadyForRoute(evaluation: ProviderCandidateEvaluation): boolean {
  return evaluation.status.available || canRouteWithOnDemandLoad(evaluation);
}

export function getSelectedProviderAttemptReason(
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

export function getStrictSelectionReason(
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

export function getAutoFallbackSelectionReason(providerId: TranslationProviderId): string {
  const label = getTranslationProviderSelectionLabel(providerId) ?? providerId;
  return `Selected ${label} because it is the first ready provider in explicit auto-fallback mode.`;
}

export function evaluateProviderPolicy(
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

export function createRouteFailureMessage(
  summary: string,
  inspection: { attempts: Array<{ reason: string }> },
): string {
  const attemptReasons = inspection.attempts
    .map((attempt) => attempt.reason.trim())
    .filter((reason, index, reasons) => reason && reasons.indexOf(reason) === index);

  if (attemptReasons.length === 0) {
    return summary;
  }

  return `${summary} ${attemptReasons.join(" ")}`;
}
