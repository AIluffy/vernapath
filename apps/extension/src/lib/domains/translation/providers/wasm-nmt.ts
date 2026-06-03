import type {
  ExecutionProvider,
  ExecutionProviderContext,
  ExecutionProviderStatus,
} from "~/lib/support/execution-providers/types";
import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import {
  type TranslationBatchRequest,
  type TranslationPairSupportResult,
  type TranslationTextRequest,
} from "~/lib/domains/translation-runtime/index.js";
import { getExecutionProviderDefinition } from "~/lib/support/execution-providers/definitions";

const WASM_NMT_DEFINITION = getExecutionProviderDefinition("wasm-nmt");
if (!WASM_NMT_DEFINITION) {
  throw new Error("Missing execution provider definition for wasm-nmt.");
}
const WASM_NMT_META = WASM_NMT_DEFINITION.meta;

type WasmNmtRuntimeModule = typeof import("~/lib/domains/translation/providers/wasm-nmt-runtime");

let wasmNmtRuntimeModulePromise: Promise<WasmNmtRuntimeModule> | undefined;

function loadWasmNmtRuntime(): Promise<WasmNmtRuntimeModule> {
  wasmNmtRuntimeModulePromise ??=
    import("~/lib/domains/translation/providers/wasm-nmt-runtime").catch((error: unknown) => {
      wasmNmtRuntimeModulePromise = undefined;
      throw error;
    });

  return wasmNmtRuntimeModulePromise;
}

function getStatusDetail(state: StoredWasmNmtRuntimeState): string {
  if (state.state === "unsupported") {
    return "Current browser runtime does not expose the minimum WebAssembly features required for the WASM NMT baseline.";
  }

  if (state.state === "download-required") {
    return "WASM NMT baseline is available in this browser but has not been initialized yet.";
  }

  if (state.state === "checking") {
    return "WASM NMT runtime is checking browser support and local initialization state.";
  }

  if (state.state === "downloading") {
    return state.progressLabel ?? "WASM NMT language pair assets are downloading.";
  }

  if (state.state === "initializing") {
    return state.progressLabel ?? "WASM NMT runtime is initializing the selected language pair.";
  }

  if (state.state === "warming-up") {
    return "WASM NMT runtime is initializing the lightweight offline translator.";
  }

  if (state.state === "ready") {
    return "WASM NMT runtime is ready for supported language pairs.";
  }

  if (state.state === "error") {
    return state.lastError ?? "WASM NMT runtime failed to initialize.";
  }

  return state.lastError ?? "WASM NMT runtime is not available.";
}

export const wasmNmtTranslationProvider: ExecutionProvider = {
  id: WASM_NMT_DEFINITION.id,
  kind: WASM_NMT_DEFINITION.kind,
  meta: WASM_NMT_META,
  executionCapabilities: WASM_NMT_DEFINITION.executionCapabilities,
  async supportsPair(
    sourceLanguage: string | undefined,
    targetLanguage: string,
    context?: ExecutionProviderContext,
  ): Promise<TranslationPairSupportResult> {
    const { supportsPair } = await loadWasmNmtRuntime();
    const supported = await supportsPair(sourceLanguage, targetLanguage, context);
    return {
      supported,
      reason: supported
        ? "WASM NMT baseline supports this language pair."
        : "WASM NMT baseline only exposes a small curated set of offline language pairs.",
    };
  },
  async initialize(context?: ExecutionProviderContext) {
    const { ensureInitialized } = await loadWasmNmtRuntime();
    await ensureInitialized(context);
    return this.getStatus(context);
  },
  async warmup(context?: ExecutionProviderContext) {
    const { ensureInitialized } = await loadWasmNmtRuntime();
    await ensureInitialized(context);
    return this.getStatus(context);
  },
  async getStatus(context?: ExecutionProviderContext): Promise<ExecutionProviderStatus> {
    const { getRuntimeState } = await loadWasmNmtRuntime();
    if (context?.enabled === false) {
      const state = await getRuntimeState(context);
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
        cachedLanguagePairs: state.cachedLanguagePairs,
        activePair: state.activePair,
        registryUrl: state.registryUrl,
        progress: state.progress,
        progressLabel: state.progressLabel,
      };
    }

    const state = await getRuntimeState(context);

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
      cachedLanguagePairs: state.cachedLanguagePairs,
      activePair: state.activePair,
      registryUrl: state.registryUrl,
      progress: state.progress,
      progressLabel: state.progressLabel,
    };
  },
  async translate(input: TranslationTextRequest, context?: ExecutionProviderContext) {
    const { translateText } = await loadWasmNmtRuntime();
    return translateText(
      input.text,
      {
        sourceLanguage: input.sourceLanguage,
        targetLanguage: input.targetLanguage,
      },
      context,
    );
  },
  async translateBatch(input: TranslationBatchRequest, context?: ExecutionProviderContext) {
    const { translateBatch } = await loadWasmNmtRuntime();
    return translateBatch(
      input.texts,
      {
        sourceLanguage: input.sourceLanguage,
        targetLanguage: input.targetLanguage,
      },
      context,
    );
  },
};
