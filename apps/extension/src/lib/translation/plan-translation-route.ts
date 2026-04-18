import { inspectAiGatewayCandidates } from "~/lib/ai/gateway";
import type { AiGatewayCandidate } from "~/lib/ai/types";
import { filterRuntimeProviderIds } from "~/lib/runtime/feature-flags";
import { getSettings, type ExtensionSettings } from "~/lib/storage/settings";
import {
  getTranslationProviderVariant,
  isManagedAiTranslationProviderId,
  listRegisteredTranslationProviderIds,
  type TranslationProviderContext,
  type TranslationProviderId,
} from "./providers/base";
import {
  resolveTranslationProviderRoute,
  type ProviderAttemptTrace,
} from "~/lib/translation/router";
import type { TranslationRequest } from "~/lib/translation/types";

export interface TranslationRouteCandidatePlan {
  providerId: TranslationProviderId;
  providerContext: TranslationProviderContext;
  providerVariant: string;
  selectionReason: string;
  attempts: ProviderAttemptTrace[];
  aiGatewayCandidate?: AiGatewayCandidate;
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
  aiGatewayCandidate?: AiGatewayCandidate,
): TranslationRouteCandidatePlan {
  return {
    providerId,
    providerContext: { ...providerContext },
    providerVariant:
      aiGatewayCandidate?.modelRef ?? getTranslationProviderVariant(providerId, providerContext),
    selectionReason,
    attempts: attempts.map((attempt) => ({ ...attempt })),
    aiGatewayCandidate,
  };
}

function getDeterministicProviderIds(): TranslationProviderId[] {
  return filterRuntimeProviderIds(listRegisteredTranslationProviderIds()).filter(
    (providerId) => providerId === "mock" || !isManagedAiTranslationProviderId(providerId),
  ) as TranslationProviderId[];
}

async function collectDeterministicCandidates(
  input: TranslationRequest,
  settings: ExtensionSettings,
  allowedProviderIds: TranslationProviderId[] | undefined,
): Promise<TranslationRouteCandidatePlan[]> {
  const candidates: TranslationRouteCandidatePlan[] = [];
  const excludedProviderIds: TranslationProviderId[] = [];
  const deterministicProviderIds = getDeterministicProviderIds();
  const scopedAllowedProviderIds =
    allowedProviderIds?.filter((providerId) => deterministicProviderIds.includes(providerId)) ??
    deterministicProviderIds;

  while (scopedAllowedProviderIds.length > 0) {
    let route;
    try {
      route = await resolveTranslationProviderRoute(input, {
        settings,
        sourceLanguage: input.sourceLanguage,
        targetLanguage: input.targetLanguage,
        excludedProviderIds,
        allowedProviderIds: scopedAllowedProviderIds,
      });
    } catch {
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

    if (excludedProviderIds.length >= scopedAllowedProviderIds.length) {
      break;
    }
  }

  return candidates;
}

function createAiGatewayAttempts(candidate: AiGatewayCandidate): ProviderAttemptTrace[] {
  return [
    {
      providerId: candidate.providerId as TranslationProviderId,
      modelRef: candidate.modelRef,
      providerVariant: candidate.modelRef,
      transport: candidate.transport,
      state: candidate.health?.status ?? "checking",
      available: candidate.health?.status === "ready",
      pairSupported: true,
      reasonCode: candidate.health?.status === "ready" ? "selected" : "not-ready",
      stage: "route",
      reason:
        candidate.health?.status === "ready"
          ? `AI gateway selected ${candidate.modelRef} as an ordered translation candidate.`
          : (candidate.health?.error ??
            `${candidate.providerLabel} is not ready for ${candidate.modelRef}.`),
    },
  ];
}

async function collectAiGatewayCandidates(
  settings: ExtensionSettings,
  allowedProviderIds: TranslationProviderId[] | undefined,
): Promise<TranslationRouteCandidatePlan[]> {
  const aiCandidates = await inspectAiGatewayCandidates({
    task: "translation",
    settings,
  });

  return aiCandidates
    .filter((candidate) =>
      allowedProviderIds
        ? allowedProviderIds.includes(candidate.providerId as TranslationProviderId)
        : true,
    )
    .map((candidate) =>
      createRouteCandidatePlan(
        candidate.providerId as TranslationProviderId,
        {
          transport: candidate.transport,
          baseUrl: candidate.baseUrl,
          model: candidate.modelId,
          timeoutMs: typeof candidate.timeoutMs === "number" ? candidate.timeoutMs : undefined,
          loadPolicy: candidate.loadPolicy,
        },
        candidate.reason,
        createAiGatewayAttempts(candidate),
        candidate,
      ),
    );
}

export async function planTranslationRoute(
  input: TranslationRequest,
  options: {
    settings?: ExtensionSettings;
    allowedProviderIds?: TranslationProviderId[];
  } = {},
): Promise<TranslationRoutePlan> {
  const settings = options.settings ?? (await getSettings());
  const candidates = [
    ...(await collectDeterministicCandidates(input, settings, options.allowedProviderIds)),
    ...(await collectAiGatewayCandidates(settings, options.allowedProviderIds)),
  ];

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
