import { ollamaAiProvider } from "~/modules/ai/providers/ollama";
import type {
  ProviderPairSupportResult,
  TranslationLanguagePair,
  TranslationProviderAdapter,
  TranslationProviderStatus,
} from "~/modules/translation/providers/base";
import type { AiProviderState } from "~/modules/ai/types";

const SUPPORTED_LANGUAGE_PAIRS: TranslationLanguagePair[] = [{ source: "any", target: "any" }];

function toStatus(state: AiProviderState): TranslationProviderStatus {
  return {
    id: "ollama",
    kind: "local-server",
    label: "Ollama",
    description:
      "Local translation adapter with a minimal health check and a future-ready OpenAI-compatible request shape.",
    state: state.status,
    available: state.available,
    detail: state.message ?? "No Ollama diagnostics available.",
    checkedAt: new Date(state.updatedAt).toISOString(),
    supportedLanguagePairs: SUPPORTED_LANGUAGE_PAIRS,
  };
}

export const ollamaTranslationProvider: TranslationProviderAdapter = {
  id: "ollama",
  kind: "local-server",
  label: "Ollama",
  description:
    "Local translation adapter with a minimal health check and a future-ready OpenAI-compatible request shape.",
  supportedLanguagePairs: SUPPORTED_LANGUAGE_PAIRS,
  async isAvailable() {
    return ollamaAiProvider.isAvailable();
  },
  async supportsPair(): Promise<ProviderPairSupportResult> {
    return {
      supported: true,
      reason: "Ollama is treated as broadly capable when a local endpoint is reachable.",
    };
  },
  async initialize() {
    await ollamaAiProvider.ensureReady?.();
    return this.getStatus();
  },
  async warmup() {
    return this.getStatus();
  },
  async getStatus() {
    return toStatus(await ollamaAiProvider.getStatus());
  },
  async translate(input) {
    const result = await ollamaAiProvider.translate({
      sourceLang: input.sourceLanguage,
      targetLang: input.targetLanguage,
      text: input.text,
    });
    return result.text;
  },
};
