import type {
  ProviderPairSupportResult,
  TranslationProviderContext,
  TranslationProviderStatus,
} from "~/lib/translation/providers/base";
import type { TranslationTextRequest } from "~/lib/translation/types";
import {
  ensureInitialized,
  getRuntimeState,
  supportsPair,
  translateBatch,
} from "~/lib/translation/providers/wasm-nmt-runtime";
import {
  createTranslationProviderMeta,
  type TranslationBatchRequest,
} from "../../../../../../packages/translation-runtime/src/index.js";

const WASM_NMT_META = createTranslationProviderMeta({
  id: "wasm-nmt",
  label: "WASM NMT",
  description:
    "Lightweight offline translation baseline that provides a deterministic in-browser fallback before heavier model providers.",
  transport: "local-runtime",
  capabilities: {
    deterministic: true,
    offline: true,
  },
});

function getStatusDetail(state: Awaited<ReturnType<typeof getRuntimeState>>): string {
  if (state.state === "unsupported") {
    return "Current browser runtime does not expose the minimum WebAssembly features required for the WASM NMT baseline.";
  }

  if (state.state === "download-required") {
    return "WASM NMT baseline is available in this browser but has not been initialized yet.";
  }

  if (state.state === "checking") {
    return "WASM NMT runtime is checking browser support and local initialization state.";
  }

  if (state.state === "warming-up") {
    return "WASM NMT runtime is initializing the lightweight offline translator.";
  }

  if (state.state === "ready") {
    return "WASM NMT runtime is ready for supported language pairs.";
  }

  return state.lastError ?? "WASM NMT runtime failed to initialize.";
}

export const wasmNmtTranslationProvider = {
  id: "wasm-nmt",
  kind: "wasm-runtime",
  meta: WASM_NMT_META,
  async isAvailable(context?: TranslationProviderContext) {
    if (context?.enabled === false) {
      return false;
    }

    const state = await getRuntimeState();
    return state.state === "ready";
  },
  async supportsPair(
    sourceLanguage: string | undefined,
    targetLanguage: string,
    _context?: TranslationProviderContext,
  ): Promise<ProviderPairSupportResult> {
    const supported = await supportsPair(sourceLanguage, targetLanguage);
    return {
      supported,
      reason: supported
        ? "WASM NMT baseline supports this language pair."
        : "WASM NMT baseline only exposes a small curated set of offline language pairs.",
    };
  },
  async initialize(_context?: TranslationProviderContext) {
    await ensureInitialized();
    return this.getStatus();
  },
  async getStatus(context?: TranslationProviderContext): Promise<TranslationProviderStatus> {
    if (context?.enabled === false) {
      const state = await getRuntimeState();
      return {
        id: "wasm-nmt",
        kind: "wasm-runtime",
        label: WASM_NMT_META.label,
        description: WASM_NMT_META.description,
        transport: WASM_NMT_META.transport,
        state: "disabled",
        available: false,
        detail: "WASM NMT is disabled in settings.",
        checkedAt: new Date().toISOString(),
        supportedLanguagePairs: state.supportedLanguagePairs,
      };
    }

    const state = await getRuntimeState();

    return {
      id: "wasm-nmt",
      kind: "wasm-runtime",
      label: WASM_NMT_META.label,
      description: WASM_NMT_META.description,
      transport: WASM_NMT_META.transport,
      state: state.state,
      available: state.state === "ready",
      detail: getStatusDetail(state),
      checkedAt: new Date().toISOString(),
      supportedLanguagePairs: state.supportedLanguagePairs,
    };
  },
  async translate(input: TranslationTextRequest, _context?: TranslationProviderContext) {
    const [translatedText] = await translateBatch([input.text], {
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
    });
    return translatedText;
  },
  async translateBatch(input: TranslationBatchRequest) {
    return translateBatch(input.texts, {
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
    });
  },
};
