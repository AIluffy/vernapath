import { webLlmAiProvider } from "~/modules/ai/providers/webllm";
import { warmupWebLlmRuntime } from "~/modules/ai/runtime/webllm-runtime";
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
    id: "webllm",
    kind: "browser-runtime",
    label: "WebLLM",
    description:
      "Browser-side enhanced provider with a managed initialization and warmup lifecycle.",
    state: state.status,
    available: state.available,
    detail: state.message ?? "No WebLLM diagnostics available.",
    checkedAt: new Date(state.updatedAt).toISOString(),
    supportedLanguagePairs: SUPPORTED_LANGUAGE_PAIRS,
  };
}

export const webLlmTranslationProvider: TranslationProviderAdapter = {
  id: "webllm",
  kind: "browser-runtime",
  label: "WebLLM",
  description:
    "Browser-side translation placeholder with a staged state machine for future model download and warmup.",
  supportedLanguagePairs: SUPPORTED_LANGUAGE_PAIRS,
  async isAvailable() {
    return webLlmAiProvider.isAvailable();
  },
  async supportsPair(): Promise<ProviderPairSupportResult> {
    return {
      supported: true,
      reason: "WebLLM is treated as theoretically capable when a compatible model is available.",
    };
  },
  async initialize() {
    await webLlmAiProvider.ensureReady?.();
    return this.getStatus();
  },
  async warmup() {
    const status = await webLlmAiProvider.getStatus();
    await warmupWebLlmRuntime(status.modelId);
    return this.getStatus();
  },
  async getStatus(): Promise<TranslationProviderStatus> {
    return toStatus(await webLlmAiProvider.getStatus());
  },
  async translate(input, context) {
    const result = await webLlmAiProvider.translate({
      sourceLang: input.sourceLanguage,
      targetLang: input.targetLanguage,
      text: input.text,
      model: context?.model,
    });
    return result.text;
  },
};
