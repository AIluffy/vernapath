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
  provider: string;
  targetLanguage: string;
  translatedNodes: number;
  mutations: TranslationMutation[];
  sourceLanguage?: string;
  selectionReason?: string;
  cacheHits?: number;
  cacheMisses?: number;
  usedOffscreen?: boolean;
  attemptedProviders?: Array<{
    providerId: string;
    state: string;
    available: boolean;
    pairSupported: boolean;
    reason: string;
  }>;
}
