import type {
  ProviderPairSupportResult,
  TranslationLanguagePair,
  TranslationProviderAdapter,
  TranslationProviderStatus,
} from "~/modules/translation/providers/base";

const MOCK_SUPPORTED_LANGUAGE_PAIRS: TranslationLanguagePair[] = [{ source: "any", target: "any" }];

function createStatus(): TranslationProviderStatus {
  return {
    id: "mock-translation",
    kind: "mock",
    label: "Mock Translation",
    description:
      "Simple local fallback that rewrites text to make fallback behavior easy to inspect.",
    state: "ready",
    available: true,
    detail: "Always available as the final fallback provider for this extension.",
    checkedAt: new Date().toISOString(),
    supportedLanguagePairs: MOCK_SUPPORTED_LANGUAGE_PAIRS,
  };
}

export const mockTranslationProvider: TranslationProviderAdapter = {
  id: "mock-translation",
  kind: "mock",
  label: "Mock Translation",
  description:
    "Simple local fallback that rewrites text to make fallback behavior easy to inspect.",
  supportedLanguagePairs: MOCK_SUPPORTED_LANGUAGE_PAIRS,
  async isAvailable() {
    return true;
  },
  async supportsPair(): Promise<ProviderPairSupportResult> {
    return {
      supported: true,
      reason: "Mock translation accepts every language pair as a deterministic last resort.",
    };
  },
  async initialize() {
    return createStatus();
  },
  async warmup() {
    return createStatus();
  },
  async getStatus() {
    return createStatus();
  },
  async translate(input) {
    return `[translated: ${input.targetLanguage}] ${input.text}`;
  },
};
