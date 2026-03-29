export type AiProviderId = "ollama" | "webllm" | "mock";

export type AiProviderStatus =
  | "ready"
  | "checking"
  | "download-required"
  | "initializing"
  | "warming-up"
  | "offline"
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
}

export interface AiTranslateResult {
  text: string;
  providerId: AiProviderId;
  model?: string;
}

export interface AiProvider {
  id: AiProviderId;
  isAvailable(): Promise<boolean>;
  getStatus(): Promise<AiProviderState>;
  ensureReady?(): Promise<void>;
  unload?(): Promise<void>;
  generate(input: AiGenerateInput): Promise<AiGenerateResult>;
  translate(input: AiTranslateInput): Promise<AiTranslateResult>;
}
