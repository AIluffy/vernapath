import {
  getSettings,
  getFallbackTranslationProviderIds,
  type ExtensionSettings,
} from "~/lib/platform/storage/settings";
import {
  getTranslationProviderVariant,
  type TranslationProviderId,
} from "~/lib/domains/translation/providers/base";
import {
  inspectTranslationProviderCandidate,
  resolveTranslationProviderRoute,
} from "~/lib/domains/translation/router";
import type {
  TranslationFallbackExecutionPlan,
  TranslationFallbackPolicy,
  TranslationFallbackPolicyContext,
  TranslationFallbackRouteCandidate,
} from "./fallback-policy";
import type { TranslationRequest } from "~/lib/domains/translation/types";

export interface TranslationRoutePlan {
  request: TranslationRequest;
  settings: ExtensionSettings;
  primary: TranslationFallbackRouteCandidate;
  fallbacks: TranslationFallbackRouteCandidate[];
  allowedProviderIds?: TranslationProviderId[];
  fallbackPolicy: TranslationFallbackExecutionPlan;
}

function createRouteCandidatePlan(
  providerId: TranslationProviderId,
  providerContext: TranslationFallbackRouteCandidate["providerContext"],
  selectionReason: string,
  attempts: TranslationFallbackRouteCandidate["attempts"],
): TranslationFallbackRouteCandidate {
  return {
    providerId,
    providerContext: { ...providerContext },
    providerVariant: getTranslationProviderVariant(providerId, providerContext),
    selectionReason,
    attempts: attempts.map((attempt) => ({ ...attempt })),
  };
}

const strictSelectedProviderPolicy: TranslationFallbackPolicy = {
  mode: "strict-selected-provider",
  async createExecutionPlan(
    context: TranslationFallbackPolicyContext,
  ): Promise<TranslationFallbackExecutionPlan> {
    const route = await resolveTranslationProviderRoute(context.input, {
      settings: context.settings,
      sourceLanguage: context.input.sourceLanguage,
      targetLanguage: context.input.targetLanguage,
      allowedProviderIds: context.allowedProviderIds,
    });
    const primary = createRouteCandidatePlan(
      route.providerId,
      route.providerContext,
      route.reason,
      route.attempts,
    );

    return {
      mode: "strict-selected-provider",
      primary,
      fallbacks: [],
    };
  },
};

async function collectExplicitAutoFallbackCandidates(
  input: TranslationRequest,
  settings: ExtensionSettings,
  allowedProviderIds: TranslationProviderId[] | undefined,
): Promise<TranslationFallbackRouteCandidate[]> {
  const orderedProviderIds = getFallbackTranslationProviderIds(settings).filter(
    (providerId, index, collection) =>
      collection.indexOf(providerId) === index &&
      (!allowedProviderIds || allowedProviderIds.includes(providerId)),
  );
  const candidates: TranslationFallbackRouteCandidate[] = [];

  for (const providerId of orderedProviderIds) {
    const inspection = await inspectTranslationProviderCandidate(providerId, input, {
      settings,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      allowedProviderIds: [providerId],
    });
    if (!inspection.decision) {
      continue;
    }

    candidates.push(
      createRouteCandidatePlan(
        inspection.decision.providerId,
        inspection.decision.providerContext,
        `Explicit auto-fallback queued ${inspection.decision.reason}`,
        inspection.decision.attempts,
      ),
    );
  }

  return candidates;
}

const explicitAutoFallbackPolicy: TranslationFallbackPolicy = {
  mode: "auto-fallback",
  async createExecutionPlan(
    context: TranslationFallbackPolicyContext,
  ): Promise<TranslationFallbackExecutionPlan> {
    const candidates = await collectExplicitAutoFallbackCandidates(
      context.input,
      context.settings,
      context.allowedProviderIds,
    );
    if (candidates.length === 0) {
      throw new Error("No provider in the explicit auto-fallback route is available.");
    }

    return {
      mode: "auto-fallback",
      primary: candidates[0],
      fallbacks: candidates.slice(1),
    };
  },
};

function resolveFallbackPolicy(settings: ExtensionSettings): TranslationFallbackPolicy {
  return settings.fallbackTranslation.mode === "auto-fallback"
    ? explicitAutoFallbackPolicy
    : strictSelectedProviderPolicy;
}

export async function planTranslationRoute(
  input: TranslationRequest,
  options: {
    settings?: ExtensionSettings;
    allowedProviderIds?: TranslationProviderId[];
  } = {},
): Promise<TranslationRoutePlan> {
  const settings = options.settings ?? (await getSettings());
  const policy = resolveFallbackPolicy(settings);
  const fallbackPolicy = await policy.createExecutionPlan({
    input,
    settings,
    allowedProviderIds: options.allowedProviderIds,
  });

  return {
    request: input,
    settings,
    primary: fallbackPolicy.primary,
    fallbacks: fallbackPolicy.fallbacks,
    allowedProviderIds: options.allowedProviderIds,
    fallbackPolicy,
  };
}
