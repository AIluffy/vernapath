import { getSettings } from "~/lib/domains/settings/store";
import { getTranslationSettings } from "~/lib/domains/translation/settings-store";
import {
  getTranslationProviderVariant,
  type TranslationProviderId,
} from "~/lib/domains/translation/providers/registry";
import { resolveTranslationProviderRoute } from "~/lib/domains/translation/router";
import type { ActiveTranslationProviderRouteCandidate } from "./active-provider-plan";
import type { TranslationRouterSettings } from "~/lib/domains/translation/router-types";
import type { TranslationRequest } from "~/lib/domains/translation/types";

export interface TranslationRoutePlan {
  request: TranslationRequest;
  settings: TranslationRouterSettings;
  activeProvider: ActiveTranslationProviderRouteCandidate;
  allowedProviderIds?: TranslationProviderId[];
}

function createRouteCandidatePlan(
  providerId: TranslationProviderId,
  providerContext: ActiveTranslationProviderRouteCandidate["providerContext"],
  selectionReason: string,
  attempts: ActiveTranslationProviderRouteCandidate["attempts"],
): ActiveTranslationProviderRouteCandidate {
  return {
    providerId,
    providerContext: { ...providerContext },
    providerVariant: getTranslationProviderVariant(providerId, providerContext),
    selectionReason,
    attempts: attempts.map((attempt) => ({ ...attempt })),
  };
}

async function createActiveProviderExecutionPlan(
  input: TranslationRequest,
  settings: TranslationRouterSettings,
  allowedProviderIds: TranslationProviderId[] | undefined,
): Promise<ActiveTranslationProviderRouteCandidate> {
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
  return primary;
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
  const activeProvider = await createActiveProviderExecutionPlan(
    input,
    settings,
    options.allowedProviderIds,
  );

  return {
    request: input,
    settings,
    activeProvider,
    allowedProviderIds: options.allowedProviderIds,
  };
}
