import type {
  ProviderPairSupportResult,
  TranslationLanguagePair,
  TranslationProviderAdapter,
  TranslationProviderContext,
  TranslationProviderStatus,
} from "~/modules/translation/providers/base";
import {
  ensureInitialized,
  getWebLlmProviderStatus,
  translateWithRuntime,
  warmupIfNeeded,
} from "~/modules/translation/providers/webllm-runtime";

function resolvePreferredModel(context?: TranslationProviderContext): string {
  return context?.model || "Llama-3.2-1B-Instruct-q4f16_1-MLC";
}

export const webLlmTranslationProvider: TranslationProviderAdapter = {
  id: "webllm",
  kind: "browser-runtime",
  label: "WebLLM",
  description:
    "Browser-side translation placeholder with a staged state machine for future model download and warmup.",
  supportedLanguagePairs: [{ source: "any", target: "any" }] as TranslationLanguagePair[],
  async isAvailable(context?: TranslationProviderContext) {
    if (context?.enabled === false) {
      return false;
    }
    const status = await getWebLlmProviderStatus(resolvePreferredModel(context));
    return status.available;
  },
  async supportsPair(): Promise<ProviderPairSupportResult> {
    return {
      supported: true,
      reason: "WebLLM is treated as theoretically capable when a compatible model is available.",
    };
  },
  async initialize(context?: TranslationProviderContext) {
    if (context?.enabled === false) {
      return this.getStatus(context);
    }
    await ensureInitialized(resolvePreferredModel(context));
    return this.getStatus(context);
  },
  async warmup(context?: TranslationProviderContext) {
    if (context?.enabled === false) {
      return this.getStatus(context);
    }
    await warmupIfNeeded(resolvePreferredModel(context));
    return this.getStatus(context);
  },
  async getStatus(context?: TranslationProviderContext): Promise<TranslationProviderStatus> {
    if (context?.enabled === false) {
      return {
        id: "webllm",
        kind: "browser-runtime",
        label: "WebLLM",
        description:
          "Browser-side enhanced provider with a managed initialization and warmup lifecycle.",
        state: "not-installed",
        available: false,
        detail: "WebLLM is disabled in settings.",
        checkedAt: new Date().toISOString(),
        supportedLanguagePairs: this.supportedLanguagePairs,
      };
    }

    const status = await getWebLlmProviderStatus(resolvePreferredModel(context));
    return {
      ...status,
      supportedLanguagePairs: this.supportedLanguagePairs,
    };
  },
  async translate(input, context) {
    return translateWithRuntime(input, resolvePreferredModel(context));
  },
};
