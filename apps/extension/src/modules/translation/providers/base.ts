import type { TranslationTextRequest } from "~/modules/translation/types";

export type ProviderState =
  | "ready"
  | "checking"
  | "not-installed"
  | "download-required"
  | "warming-up"
  | "offline"
  | "unsupported"
  | "error";

export type TranslationProviderId = "mock-translation" | "ollama" | "wasm-nmt" | "webllm";

export type TranslationProviderKind = "mock" | "local-server" | "wasm-runtime" | "browser-runtime";

export interface TranslationLanguagePair {
  source: string;
  target: string;
}

export interface ProviderPairSupportResult {
  supported: boolean;
  reason: string;
}

export interface TranslationProviderContext {
  baseUrl?: string;
  model?: string;
  enabled?: boolean;
  autoWarmup?: boolean;
  sourceLanguage?: string;
  targetLanguage?: string;
  currentMode?: "lite" | "enhanced";
  timeoutMs?: number;
}

export interface TranslationProviderStatus {
  id: TranslationProviderId;
  kind: TranslationProviderKind;
  label: string;
  description: string;
  state: ProviderState;
  available: boolean;
  detail: string;
  checkedAt: string;
  supportedLanguagePairs?: TranslationLanguagePair[];
}

export interface TranslationProviderAdapter {
  id: TranslationProviderId;
  kind: TranslationProviderKind;
  label: string;
  description: string;
  supportedLanguagePairs?: TranslationLanguagePair[];
  isAvailable(context?: TranslationProviderContext): Promise<boolean>;
  supportsPair?(
    sourceLanguage: string | undefined,
    targetLanguage: string,
    context?: TranslationProviderContext,
  ): Promise<ProviderPairSupportResult>;
  initialize?(context?: TranslationProviderContext): Promise<TranslationProviderStatus>;
  warmup?(context?: TranslationProviderContext): Promise<TranslationProviderStatus>;
  translate(input: TranslationTextRequest, context?: TranslationProviderContext): Promise<string>;
  getStatus(context?: TranslationProviderContext): Promise<TranslationProviderStatus>;
}
