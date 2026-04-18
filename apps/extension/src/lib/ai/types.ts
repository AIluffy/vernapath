import type {
  TranslationExecutionHost,
  TranslationExecutionProviderRef,
  TranslationTransport,
} from "../../../../../packages/translation-runtime/src/index.js";

export type AiProviderId = "ollama" | "webllm" | "gateway" | "lmstudio" | "mock";

export type AiProviderStatus =
  | "ready"
  | "checking"
  | "downloading"
  | "download-required"
  | "initializing"
  | "warming-up"
  | "disabled"
  | "not-installed"
  | "offline"
  | "unavailable"
  | "unsupported"
  | "error";

export type WebLlmRuntimeStatus =
  | "checking"
  | "unsupported"
  | "download-required"
  | "initializing"
  | "warming-up"
  | "ready"
  | "error";

export type WebLlmRuntimeTransport = "none" | "official-engine" | "placeholder" | "external";
export type WebLlmRuntimeHost = "none" | "offscreen";
export type WebLlmRuntimeLoadSource = "cold-start" | "cache-reused" | "host-rebuild";

export interface WebLlmRuntimeDiagnostics {
  gpuVendor?: string;
  maxStorageBufferBindingSize?: number;
}

export interface StoredWebLlmRuntimeState {
  state: WebLlmRuntimeStatus;
  model: string;
  supported: boolean;
  host: WebLlmRuntimeHost;
  hostSessionId?: string;
  hostCheckedAt?: string;
  initializedAt?: string;
  warmedUpAt?: string;
  lastError?: string;
  loadSource?: WebLlmRuntimeLoadSource;
  lastLoadDurationMs?: number;
  transport: WebLlmRuntimeTransport;
  progress?: number;
  progressLabel?: string;
  progressElapsedMs?: number;
  diagnostics?: WebLlmRuntimeDiagnostics;
  updatedAt: string;
}

export interface AiProviderState {
  id: AiProviderId;
  status: AiProviderStatus;
  message?: string;
  modelId?: string;
  available: boolean;
  updatedAt: number;
}

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type AiResponseFormat =
  | {
      type: "text";
    }
  | {
      type: "json_object";
      schemaName?: string;
    };

export interface AiGenerationTaskConfig {
  kind: "general" | "translation" | "structured-detection";
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  stop?: string[];
  responseFormat?: AiResponseFormat;
}

export interface AiGenerateInput {
  system?: string;
  prompt?: string;
  messages?: AiMessage[];
  model?: string;
  baseUrl?: string;
  transport?: TranslationTransport;
  currentHost?: TranslationExecutionHost;
  generation?: AiGenerationTaskConfig;
  structured?: boolean;
  schema?: unknown;
  stream?: boolean;
}

export interface AiGenerateResult {
  text: string;
  providerId: AiProviderId;
  model?: string;
  raw?: unknown;
}

export interface AiTranslateInput {
  sourceLang?: string;
  targetLang: string;
  text: string;
  model?: string;
  baseUrl?: string;
  transport?: TranslationTransport;
  currentHost?: TranslationExecutionHost;
}

export interface AiProviderExecutionContext {
  model?: string;
  baseUrl?: string;
  transport?: TranslationTransport;
  currentHost?: TranslationExecutionHost;
}

export interface AiTranslateResult {
  text: string;
  providerId: AiProviderId;
  model?: string;
}

export interface AiTranslationDispatchRequest {
  providerId: AiProviderId;
  sourceLang?: string;
  targetLang: string;
  text: string;
  model?: string;
  baseUrl?: string;
  transport?: TranslationTransport;
}

export interface AiTranslationBatchDispatchRequest {
  providerId: AiProviderId;
  sourceLang?: string;
  targetLang: string;
  texts: string[];
  model?: string;
  baseUrl?: string;
  transport?: TranslationTransport;
}

export interface AiTranslationDispatchResult extends AiTranslateResult {
  execution: TranslationExecutionProviderRef;
  raw?: unknown;
}

export interface AiTranslationBatchDispatchResult {
  providerId: AiProviderId;
  model?: string;
  texts: string[];
  execution: TranslationExecutionProviderRef;
}

export interface AiProviderTaskInput extends AiProviderExecutionContext {
  task: "provider.get-status" | "provider.initialize" | "provider.warmup";
}

export interface AiProviderTaskRequest extends AiProviderTaskInput {
  providerId: AiProviderId;
}

export interface AiProviderTaskResult {
  providerId: AiProviderId;
  state: AiProviderState;
  execution: TranslationExecutionProviderRef;
}

export interface AiDispatcherOptions {
  currentHost?: TranslationExecutionHost;
}

export interface AiProvider {
  id: AiProviderId;
  isAvailable(): Promise<boolean>;
  getStatus(input?: AiProviderExecutionContext): Promise<AiProviderState>;
  ensureReady?(input?: AiProviderExecutionContext): Promise<void>;
  unload?(input?: AiProviderExecutionContext): Promise<void>;
  runTask?(input: AiProviderTaskInput): Promise<AiProviderState>;
  generate(input: AiGenerateInput): Promise<AiGenerateResult>;
  translate(input: AiTranslateInput): Promise<AiTranslateResult>;
}
