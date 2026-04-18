import type {
  TranslationBatchRequest,
  TranslationExecutionHost,
  TranslationLanguagePair,
  TranslationProviderContext,
  TranslationProviderMeta,
  TranslationProviderStatus,
  TranslationTextRequest,
  TranslationTransport,
} from "../../../../../packages/translation-runtime/src/index.js";
import type { AiGenerateInput, AiGenerateResult } from "~/lib/ai/types";

export type ExecutionProviderId =
  | "ollama"
  | "webllm"
  | "wasm-nmt"
  | "gateway"
  | "lmstudio"
  | "libretranslate"
  | "mock";

export type ExecutionCapability =
  | "translate-text"
  | "translate-batch"
  | "generate-text"
  | "structured-detect";

export type ExecutionProviderLoadPolicy = "manual" | "on-select" | "eager";

export type ExecutionProviderKind =
  | "mock"
  | "local-server"
  | "wasm-runtime"
  | "browser-runtime"
  | "remote-service";

export interface ExecutionProviderContext extends TranslationProviderContext {
  loadPolicy?: ExecutionProviderLoadPolicy;
  currentHost?: TranslationExecutionHost;
}

export interface ExecutionProviderStatus extends TranslationProviderStatus {
  kind: ExecutionProviderKind;
  activePair?: TranslationLanguagePair;
  cachedLanguagePairs?: TranslationLanguagePair[];
  registryUrl?: string;
  progress?: number;
  progressLabel?: string;
}

export interface ExecutionProvider {
  id: ExecutionProviderId;
  kind: ExecutionProviderKind;
  meta: TranslationProviderMeta;
  executionCapabilities: readonly ExecutionCapability[];
  getStatus(
    context?: ExecutionProviderContext,
  ): Promise<ExecutionProviderStatus> | ExecutionProviderStatus;
  initialize?(
    context?: ExecutionProviderContext,
  ): Promise<ExecutionProviderStatus> | ExecutionProviderStatus;
  warmup?(
    context?: ExecutionProviderContext,
  ): Promise<ExecutionProviderStatus> | ExecutionProviderStatus;
  supportsPair?(
    sourceLanguage: string | undefined,
    targetLanguage: string,
    context?: ExecutionProviderContext,
  ): Promise<{ supported: boolean; reason: string }> | { supported: boolean; reason: string };
  translate?(
    request: TranslationTextRequest,
    context?: ExecutionProviderContext,
  ): Promise<string> | string;
  translateBatch?(
    request: TranslationBatchRequest,
    context?: ExecutionProviderContext,
  ): Promise<string[]> | string[];
  generate?(input: AiGenerateInput, context?: ExecutionProviderContext): Promise<AiGenerateResult>;
}

export interface ExecutionDispatchResult {
  texts: string[];
  providerId: ExecutionProviderId;
  transport: TranslationTransport;
  executionHost: "content" | "background" | "offscreen";
  executionMode: "single" | "provider-batch";
  model?: string;
  baseUrl?: string;
  registryUrl?: string;
}

export type ExecutionProviderTask =
  | "provider.get-status"
  | "provider.initialize"
  | "provider.warmup";

export interface ExecutionProviderTaskResult {
  providerId: ExecutionProviderId;
  status: ExecutionProviderStatus;
  executionHost: "content" | "background" | "offscreen";
  model?: string;
  baseUrl?: string;
  registryUrl?: string;
}
