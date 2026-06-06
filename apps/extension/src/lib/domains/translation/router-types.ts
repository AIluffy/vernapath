import type { SettingsState } from "~/lib/domains/settings/store";
import type { TranslationSettings } from "~/lib/domains/translation/settings-store";
import type {
  TranslationProviderContext,
  TranslationProviderId,
  TranslationProviderStatus,
  TranslationRouteAttemptReasonCode,
} from "~/lib/domains/translation/providers/registry";

export interface TranslationRouterSettings extends SettingsState, TranslationSettings {}

export interface TranslationRouterContext extends TranslationProviderContext {
  settings?: TranslationRouterSettings;
  excludedProviderIds?: TranslationProviderId[];
  allowedProviderIds?: TranslationProviderId[];
}

export interface ProviderAttemptTrace {
  providerId: TranslationProviderId;
  modelRef?: string;
  providerVariant?: string;
  transport?: TranslationProviderStatus["transport"];
  state: string;
  available: boolean;
  pairSupported: boolean;
  reasonCode?: TranslationRouteAttemptReasonCode;
  stage?: "route" | "fallback";
  reason: string;
}

export interface TranslationRouteDecision {
  providerId: TranslationProviderId;
  providerContext: TranslationProviderContext;
  attempts: ProviderAttemptTrace[];
  reason: string;
}

export interface TranslationRouteInspection {
  attempts: ProviderAttemptTrace[];
  decision?: TranslationRouteDecision;
}
