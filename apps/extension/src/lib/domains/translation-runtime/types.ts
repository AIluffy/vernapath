export type TranslationProviderId = string;

export type TranslationTransport = "local-runtime" | "browser-direct" | "http-api";

export type TranslationTaskKind = "page-fallback" | "batch";
export type TranslationProviderState =
  | "checking"
  | "downloading"
  | "initializing"
  | "ready"
  | "warming-up"
  | "download-required"
  | "offline"
  | "unsupported"
  | "disabled"
  | "not-installed"
  | "unavailable"
  | "error";

export interface TranslationLanguagePair {
  source: string;
  target: string;
}

export interface TranslationPairSupportResult {
  supported: boolean;
  reason: string;
}

export type TranslationProviderCapabilityValue = string | number | boolean | null;

export interface TranslationProviderCapabilityMap {
  [capability: string]: TranslationProviderCapabilityValue;
}

export interface TranslationProviderSetupRequirement {
  id: string;
  label: string;
  description: string;
  required?: boolean;
  learnMoreUrl?: string;
}

export interface TranslationProviderMeta {
  id: TranslationProviderId;
  label: string;
  description: string;
  transport: TranslationTransport;
  supportedTransports?: TranslationTransport[];
  recommendedTransport?: TranslationTransport;
  setupRequirements?: TranslationProviderSetupRequirement[];
  supportedLanguagePairs?: TranslationLanguagePair[];
  capabilities?: TranslationProviderCapabilityMap;
}

export interface TranslationProviderContext {
  transport?: TranslationTransport;
  baseUrl?: string;
  model?: string;
  prompt?: string;
  contextWindow?: number;
  apiKeyRef?: string;
  region?: string;
  registryUrl?: string;
  enabled?: boolean;
  autoWarmup?: boolean;
  eagerLifecycle?: boolean;
  loadPolicy?: "manual" | "on-select" | "eager";
  translationTask?: TranslationTaskKind;
  autoFallback?: boolean;
  allowBrowserRuntimeTranslation?: boolean;
  sourceLanguage?: string;
  targetLanguage?: string;
  currentMode?: "lite" | "enhanced";
  timeoutMs?: number;
}

export type TranslationExecutionHost = "background" | "offscreen";

export interface TranslationExecutionProviderRef {
  providerId: TranslationProviderId;
  transport: TranslationTransport;
  host: TranslationExecutionHost;
  model?: string;
  baseUrl?: string;
}

export interface TranslationExecutionRequest {
  provider: TranslationExecutionProviderRef;
  sourceLanguage?: string;
  targetLanguage: string;
  text: string;
}

export interface TranslationBatchExecutionRequest {
  provider: TranslationExecutionProviderRef;
  sourceLanguage?: string;
  targetLanguage: string;
  texts: string[];
}

export interface TranslationExecutionResult {
  provider: TranslationExecutionProviderRef;
  text: string;
}

export interface TranslationTextRequest {
  sourceLanguage?: string;
  targetLanguage: string;
  text: string;
}

export interface TranslationBatchRequest {
  sourceLanguage?: string;
  targetLanguage: string;
  texts: string[];
}

export interface TranslationProviderStatus {
  id: TranslationProviderId;
  label: string;
  description: string;
  transport: TranslationTransport;
  state: TranslationProviderState;
  available: boolean;
  detail: string;
  checkedAt: string;
  supportedLanguagePairs?: TranslationLanguagePair[];
  setupRequirements?: TranslationProviderSetupRequirement[];
  capabilities?: TranslationProviderCapabilityMap;
}

export interface TranslationProvider {
  id: TranslationProviderId;
  meta: TranslationProviderMeta;
  getStatus(
    context?: TranslationProviderContext,
  ): Promise<TranslationProviderStatus> | TranslationProviderStatus;
  supportsPair?(
    sourceLanguage: string | undefined,
    targetLanguage: string,
    context?: TranslationProviderContext,
  ): Promise<TranslationPairSupportResult> | TranslationPairSupportResult;
  translate(
    request: TranslationTextRequest,
    context?: TranslationProviderContext,
  ): Promise<string> | string;
  translateBatch?(
    request: TranslationBatchRequest,
    context?: TranslationProviderContext,
  ): Promise<string[]> | string[];
}
