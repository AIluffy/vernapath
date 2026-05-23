import type { FallbackTranslationMode } from "~/lib/domains/translation/selection";
import type { TranslationRouterSettings } from "~/lib/domains/translation/router-types";
import type {
  TranslationProviderContext,
  TranslationProviderId,
} from "~/lib/domains/translation/providers/base";
import type { LatestRouteTraceAttempt, TranslationRequest } from "~/lib/domains/translation/types";

export interface TranslationFallbackRouteCandidate {
  providerId: TranslationProviderId;
  providerContext: TranslationProviderContext;
  providerVariant: string;
  selectionReason: string;
  attempts: LatestRouteTraceAttempt[];
}

export interface TranslationFallbackExecutionPlan {
  mode: FallbackTranslationMode;
  primary: TranslationFallbackRouteCandidate;
  fallbacks: TranslationFallbackRouteCandidate[];
}

export interface TranslationFallbackPolicyContext {
  input: TranslationRequest;
  settings: TranslationRouterSettings;
  allowedProviderIds?: TranslationProviderId[];
}

export interface TranslationFallbackPolicy {
  readonly mode: FallbackTranslationMode;
  createExecutionPlan(
    context: TranslationFallbackPolicyContext,
  ): Promise<TranslationFallbackExecutionPlan>;
}
