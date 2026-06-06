import type {
  TranslationProviderContext,
  TranslationProviderId,
} from "~/lib/domains/translation/providers/registry";
import type { LatestRouteTraceAttempt } from "~/lib/domains/translation/types";

export interface ActiveTranslationProviderRouteCandidate {
  providerId: TranslationProviderId;
  providerContext: TranslationProviderContext;
  providerVariant: string;
  selectionReason: string;
  attempts: LatestRouteTraceAttempt[];
}
