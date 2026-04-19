import type { ExtensionSettings } from "~/lib/storage/settings";
import type { FallbackTranslationMode } from "~/lib/translation/selection";
import type {
  TranslationProviderContext,
  TranslationProviderId,
} from "~/lib/translation/providers/base";
import type { LatestRouteTraceAttempt, TranslationRequest } from "~/lib/translation/types";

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
  settings: ExtensionSettings;
  allowedProviderIds?: TranslationProviderId[];
}

export interface TranslationFallbackPolicy {
  readonly mode: FallbackTranslationMode;
  createExecutionPlan(
    context: TranslationFallbackPolicyContext,
  ): Promise<TranslationFallbackExecutionPlan>;
}
