import type {
  TranslationProviderId,
  TranslationRouteAttemptReasonCode,
  TranslationRouteAttemptStage,
  TranslationTransport,
} from "~/lib/domains/translation/providers/base";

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

export interface TranslationProgress {
  state: "running" | "complete";
  translatedNodes: number;
  totalNodes: number;
  percentage: number;
}

export interface LatestRouteTraceAttempt {
  providerId: TranslationProviderId;
  modelRef?: string;
  providerVariant?: string;
  transport?: TranslationTransport;
  state: string;
  available: boolean;
  pairSupported: boolean;
  reasonCode?: TranslationRouteAttemptReasonCode;
  stage?: TranslationRouteAttemptStage;
  reason: string;
}

export interface LatestRouteTrace {
  requestedSourceLanguage?: string;
  requestedTargetLanguage: string;
  selectedProvider?: TranslationProviderId;
  selectedTransport?: TranslationTransport;
  selectedProviderVariant?: string;
  selectionReason?: string;
  attempts: LatestRouteTraceAttempt[];
  cacheHits?: number;
  cacheMisses?: number;
  translatedNodes?: number;
  executionHost?: "content" | "background" | "offscreen";
  executionMode?: "single" | "provider-batch";
  fallbackTriggered?: boolean;
  primaryFailureReason?: string;
  domTranslationState?: "idle" | "translated" | "restoring";
  outcome:
    | "route-selected"
    | "translation-success"
    | "translation-failed"
    | "native-success"
    | "native-failed"
    | "restore-started"
    | "restore-success"
    | "restore-skipped";
  detail?: string;
  updatedAt: string;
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
  executionHost?: "content" | "background" | "offscreen";
  executionMode?: "single" | "provider-batch";
  latestRouteTrace?: LatestRouteTrace;
  attemptedProviders?: LatestRouteTraceAttempt[];
}
