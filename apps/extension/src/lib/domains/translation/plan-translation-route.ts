import { getSettings } from "~/lib/domains/settings/store";
import { getTranslationSettings } from "~/lib/domains/translation/settings-store";
import {
  getTranslationProviderVariant,
  type TranslationProviderId,
} from "~/lib/domains/translation/providers/registry";
import { resolveTranslationProviderRoute } from "~/lib/domains/translation/router";
import type {
  TranslationFallbackExecutionPlan,
  TranslationFallbackRouteCandidate,
} from "./fallback-policy";
import type { TranslationRouterSettings } from "~/lib/domains/translation/router-types";
import type { TranslationRequest } from "~/lib/domains/translation/types";

export interface TranslationRoutePlan {
  request: TranslationRequest;
  settings: TranslationRouterSettings;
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

async function createSelectedProviderExecutionPlan(
  input: TranslationRequest,
  settings: TranslationRouterSettings,
  allowedProviderIds: TranslationProviderId[] | undefined,
): Promise<TranslationFallbackExecutionPlan> {
  const route = await resolveTranslationProviderRoute(input, {
    settings,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    allowedProviderIds,
  });
  const primary = createRouteCandidatePlan(
    route.providerId,
    route.providerContext,
    route.reason,
    route.attempts,
  );

  return {
    primary,
    fallbacks: [],
  };
}

export async function planTranslationRoute(
  input: TranslationRequest,
  options: {
    settings?: TranslationRouterSettings;
    allowedProviderIds?: TranslationProviderId[];
  } = {},
): Promise<TranslationRoutePlan> {
  const settings =
    options.settings ??
    ({
      ...(await getSettings()),
      ...(await getTranslationSettings()),
    } satisfies TranslationRouterSettings);
  const fallbackPolicy = await createSelectedProviderExecutionPlan(
    input,
    settings,
    options.allowedProviderIds,
  );

  return {
    request: input,
    settings,
    primary: fallbackPolicy.primary,
    fallbacks: fallbackPolicy.fallbacks,
    allowedProviderIds: options.allowedProviderIds,
    fallbackPolicy,
  };
}
