import {
  getTranslationProviderVariant,
  type TranslationProviderContext,
  type TranslationProviderId,
} from "./providers/base";
import {
  resolveTranslationProviderRoute,
  type ProviderAttemptTrace,
} from "~/lib/translation/router";
import { getSettings, type ExtensionSettings } from "~/lib/storage/settings";
import type { TranslationRequest } from "~/lib/translation/types";

export interface TranslationRouteCandidatePlan {
  providerId: TranslationProviderId;
  providerContext: TranslationProviderContext;
  providerVariant: string;
  selectionReason: string;
  attempts: ProviderAttemptTrace[];
}

export interface TranslationRoutePlan {
  request: TranslationRequest;
  settings: ExtensionSettings;
  candidates: TranslationRouteCandidatePlan[];
  primary: TranslationRouteCandidatePlan;
  allowedProviderIds?: TranslationProviderId[];
}

function createRouteCandidatePlan(
  providerId: TranslationProviderId,
  providerContext: TranslationProviderContext,
  selectionReason: string,
  attempts: ProviderAttemptTrace[],
): TranslationRouteCandidatePlan {
  return {
    providerId,
    providerContext: { ...providerContext },
    providerVariant: getTranslationProviderVariant(providerId, providerContext),
    selectionReason,
    attempts: attempts.map((attempt) => ({ ...attempt })),
  };
}

export async function planTranslationRoute(
  input: TranslationRequest,
  options: {
    settings?: ExtensionSettings;
    allowedProviderIds?: TranslationProviderId[];
  } = {},
): Promise<TranslationRoutePlan> {
  const settings = options.settings ?? (await getSettings());
  const candidates: TranslationRouteCandidatePlan[] = [];
  const excludedProviderIds: TranslationProviderId[] = [];

  while (true) {
    const route = await resolveTranslationProviderRoute(input, {
      settings,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      excludedProviderIds,
      allowedProviderIds: options.allowedProviderIds,
    });

    if (candidates.some((candidate) => candidate.providerId === route.providerId)) {
      break;
    }

    candidates.push(
      createRouteCandidatePlan(
        route.providerId,
        route.providerContext,
        route.reason,
        route.attempts,
      ),
    );
    excludedProviderIds.push(route.providerId);

    if (excludedProviderIds.length >= 8) {
      break;
    }
  }

  if (candidates.length === 0) {
    throw new Error("No translation route candidates were available.");
  }

  return {
    request: input,
    settings,
    candidates,
    primary: candidates[0],
    allowedProviderIds: options.allowedProviderIds,
  };
}
