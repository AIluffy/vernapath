import { mockAiProvider } from "~/modules/ai/providers/mock";
import type {
  ProviderPairSupportResult,
  TranslationLanguagePair,
  TranslationProviderAdapter,
  TranslationProviderStatus,
} from "~/modules/translation/providers/base";

const MOCK_SUPPORTED_LANGUAGE_PAIRS: TranslationLanguagePair[] = [{ source: "any", target: "any" }];

function createStatus(): TranslationProviderStatus {
  return {
    id: "mock",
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
  id: "mock",
  kind: "mock",
  label: "Mock Translation",
  description:
    "Simple local fallback that rewrites text to make fallback behavior easy to inspect.",
  supportedLanguagePairs: MOCK_SUPPORTED_LANGUAGE_PAIRS,
  async isAvailable() {
    return mockAiProvider.isAvailable();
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
    await mockAiProvider.getStatus();
    return createStatus();
  },
  async translate(input) {
    const result = await mockAiProvider.translate({
      sourceLang: input.sourceLanguage,
      targetLang: input.targetLanguage,
      text: input.text,
    });
    return result.text;
  },
};
