import type {
  TranslationProviderId,
  TranslationRouteAttemptReasonCode,
  TranslationRouteAttemptStage,
} from "~/lib/translation/providers/base";

export interface TranslationTextRequest {
  sourceLanguage?: string;
  targetLanguage: string;
  text: string;
}

export interface TranslationRequest {
  sourceLanguage?: string;
  targetLanguage: string;
  maxNodes?: number;
}

export interface TranslationMutation {
  originalText: string;
  translatedText: string;
}

export interface TranslationResult {
  status: "success" | "failed";
  provider: TranslationProviderId;
  targetLanguage: string;
  translatedNodes: number;
  mutations: TranslationMutation[];
  sourceLanguage?: string;
  selectionReason?: string;
  cacheHits?: number;
  cacheMisses?: number;
  usedOffscreen?: boolean;
  attemptedProviders?: Array<{
    providerId: TranslationProviderId;
    state: string;
    available: boolean;
    pairSupported: boolean;
    reasonCode?: TranslationRouteAttemptReasonCode;
    stage?: TranslationRouteAttemptStage;
    reason: string;
  }>;
}
