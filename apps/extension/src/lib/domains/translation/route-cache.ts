import type {
  TranslationProviderContext,
  TranslationProviderId,
} from "~/lib/domains/translation/providers/registry";
import type { ProviderCandidateEvaluation } from "~/lib/domains/translation/route-policy";
import type { TranslationRequest } from "~/lib/domains/translation/types";

const PROVIDER_INSPECTION_CACHE_TTL_MS = 2_000;
const providerInspectionCache = new Map<
  string,
  { createdAt: number; evaluation: ProviderCandidateEvaluation }
>();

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
    context.prompt ?? "",
    context.registryUrl ?? "",
    String(context.enabled),
    context.currentMode ?? "",
    context.translationTask ?? "",
    String(context.autoFallback),
    String(context.allowBrowserRuntimeTranslation),
  ].join("::");
}

export function clearTranslationRouteInspectionCache(): void {
  providerInspectionCache.clear();
}

export function readProviderCandidateEvaluationCache(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  context: TranslationProviderContext,
): ProviderCandidateEvaluation | null {
  const cacheKey = createProviderInspectionCacheKey(providerId, input, context);
  const cached = providerInspectionCache.get(cacheKey);
  if (!cached || Date.now() - cached.createdAt > PROVIDER_INSPECTION_CACHE_TTL_MS) {
    return null;
  }

  return cloneProviderCandidateEvaluation(cached.evaluation);
}

export function writeProviderCandidateEvaluationCache(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  context: TranslationProviderContext,
  evaluation: ProviderCandidateEvaluation,
): void {
  providerInspectionCache.set(createProviderInspectionCacheKey(providerId, input, context), {
    createdAt: Date.now(),
    evaluation: cloneProviderCandidateEvaluation(evaluation),
  });
}
