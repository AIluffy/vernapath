import type {
  TranslationExecutionHost,
  TranslationExecutionProviderRef,
  TranslationTransport,
} from "~/lib/domains/translation-runtime/index.js";
import type { ExecutionProviderLoadPolicy } from "~/lib/support/execution-providers/types";

export type BuiltinAiProviderId = "ollama" | "webllm" | "mock";
export type AiProviderId = string;
export type AiModelRef = `${string}/${string}`;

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
  contextWindow?: number;
  headers?: Record<string, string>;
  transport?: TranslationTransport;
  currentHost?: TranslationExecutionHost;
  timeoutMs?: number | false;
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
  prompt?: string;
  baseUrl?: string;
  contextWindow?: number;
  headers?: Record<string, string>;
  transport?: TranslationTransport;
  currentHost?: TranslationExecutionHost;
  timeoutMs?: number | false;
}

export interface AiTranslateBatchInput {
  sourceLang?: string;
  targetLang: string;
  texts: string[];
  model?: string;
  prompt?: string;
  baseUrl?: string;
  contextWindow?: number;
  headers?: Record<string, string>;
  transport?: TranslationTransport;
  currentHost?: TranslationExecutionHost;
  timeoutMs?: number | false;
}

export interface AiTranslateBatchResult {
  texts: string[];
  providerId: AiProviderId;
  model?: string;
}

export interface AiProviderExecutionContext {
  model?: string;
  prompt?: string;
  baseUrl?: string;
  contextWindow?: number;
  headers?: Record<string, string>;
  transport?: TranslationTransport;
  currentHost?: TranslationExecutionHost;
  timeoutMs?: number | false;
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
  prompt?: string;
  baseUrl?: string;
  contextWindow?: number;
  headers?: Record<string, string>;
  transport?: TranslationTransport;
  timeoutMs?: number | false;
}

export interface AiTranslationBatchDispatchRequest {
  providerId: AiProviderId;
  sourceLang?: string;
  targetLang: string;
  texts: string[];
  model?: string;
  prompt?: string;
  baseUrl?: string;
  contextWindow?: number;
  headers?: Record<string, string>;
  transport?: TranslationTransport;
  timeoutMs?: number | false;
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

export interface AiModelOptions {
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  reasoningEffort?: string;
  textVerbosity?: string;
  disabled?: boolean;
}

export interface AiProviderOptions {
  baseUrl?: string;
  timeoutMs?: number | false;
  chunkTimeoutMs?: number | false;
  healthcheckPath?: string;
  loadPolicy?: ExecutionProviderLoadPolicy;
  defaultHeaders?: Record<string, string>;
}

export interface AiProviderOverride {
  label?: string;
  apiUrl?: string;
  defaultModel?: string;
  options?: AiProviderOptions;
  modelOptions?: Record<string, AiModelOptions>;
}

export interface OpenAiCompatibleProviderConfig {
  providerId: string;
  label: string;
  baseUrl: string;
  apiKeyRef?: string;
  modelAllowlist?: string[];
  headers?: Record<string, string>;
  options?: AiProviderOptions;
  defaultModel?: string;
  models?: Record<string, AiModelOptions>;
  preset?: "gateway" | "lmstudio";
}

export interface AiSettings {
  smallModel?: AiModelRef;
  enabledProviders: string[];
  disabledProviders: string[];
  providerOverrides: Record<string, AiProviderOverride>;
  customProviders: Record<string, OpenAiCompatibleProviderConfig>;
  retryCount: number;
  timeoutMs: number | false;
  catalogMaxAgeHours: number;
}

export interface AiCatalogModel {
  id: string;
  name: string;
  providerId: string;
  modelRef: AiModelRef;
  family?: string;
  attachment?: boolean;
  reasoning?: boolean;
  toolCall?: boolean;
  temperature?: boolean;
  knowledge?: string;
  releaseDate?: string;
  lastUpdated?: string;
  inputModalities: string[];
  outputModalities: string[];
  openWeights?: boolean;
  contextWindow?: number;
  outputLimit?: number;
  costInput?: number;
  costOutput?: number;
  catalogSource: "models.dev" | "local-overlay" | "custom-provider";
}

export interface AiCatalogProvider {
  id: string;
  name: string;
  label: string;
  apiUrl?: string;
  docUrl?: string;
  npmPackage?: string;
  logoUrl?: string;
  env?: string[];
  transport: TranslationTransport;
  available: boolean;
  catalogSource: "models.dev" | "local-overlay" | "custom-provider";
  defaultModel?: AiModelRef;
  models: Record<string, AiCatalogModel>;
}

export interface AiCatalogSnapshot {
  providers: Record<string, AiCatalogProvider>;
  updatedAt: string;
  source: "network" | "cache" | "fallback";
}

export interface AiProviderCredentialEntry {
  apiKey?: string;
  headers?: Record<string, string>;
  oauth?: AiProviderOAuthCredential;
  authMode?: "api-key" | "oauth";
}

export interface AiProviderOAuthCredential {
  provider: "openai";
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  tokenType?: "Bearer";
  scope?: string;
  accountId?: string;
}

export interface AiCredentialStore {
  providers: Record<string, AiProviderCredentialEntry>;
}

export interface AiProviderHealthSnapshot {
  providerId: string;
  status: AiProviderStatus;
  checkedAt: string;
  latencyMs?: number;
  availableModels?: string[];
  error?: string;
  resolvedBaseUrl?: string;
  modelId?: string;
  catalogSource?: AiCatalogProvider["catalogSource"];
}

export interface AiHealthStore {
  providers: Record<string, AiProviderHealthSnapshot>;
}

export interface AiResolvedProviderInput {
  providerId: AiProviderId;
  modelId: string;
  baseUrl?: string;
  transport: TranslationTransport;
}

export interface ResolvedAiExecutionConfig {
  providerId: AiProviderId;
  providerLabel: string;
  modelRef: AiModelRef;
  modelId: string;
  catalogSource: AiCatalogProvider["catalogSource"];
  transport: TranslationTransport;
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutMs?: number | false;
  chunkTimeoutMs?: number | false;
  healthcheckPath?: string;
  loadPolicy?: ExecutionProviderLoadPolicy;
  generation?: AiModelOptions;
  auth?: {
    type: "openai-oauth";
    accessToken: string;
    refreshToken?: string;
    expiresAt?: string;
    accountId?: string;
  };
}

export interface AiGatewayCandidate extends ResolvedAiExecutionConfig {
  order: number;
  reason: string;
  health?: AiProviderHealthSnapshot | null;
}

export interface AiGatewayExecutionResult {
  providerId: string;
  modelRef: AiModelRef;
  modelId: string;
  text: string;
  raw?: unknown;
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
  translateBatch?(input: AiTranslateBatchInput): Promise<AiTranslateBatchResult>;
}
