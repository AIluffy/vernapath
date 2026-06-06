import type {
  TranslationProviderContext,
  TranslationProviderId,
} from "~/lib/domains/translation/providers/registry";
import type { LatestRouteTraceAttempt } from "~/lib/domains/translation/types";

export interface TranslationFallbackRouteCandidate {
  providerId: TranslationProviderId;
  providerContext: TranslationProviderContext;
  providerVariant: string;
  selectionReason: string;
  attempts: LatestRouteTraceAttempt[];
}

export interface TranslationFallbackExecutionPlan {
  primary: TranslationFallbackRouteCandidate;
  fallbacks: TranslationFallbackRouteCandidate[];
}
