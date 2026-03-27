export type AiProviderId = "ollama" | "webllm" | "mock";

export type AiProviderStatus =
  | "ready"
  | "checking"
  | "download-required"
  | "warming-up"
  | "offline"
  | "unsupported"
  | "error";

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

export interface AiGenerateInput {
  system?: string;
  prompt?: string;
  messages?: AiMessage[];
  model?: string;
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
  generate(input: AiGenerateInput): Promise<AiGenerateResult>;
  translate(input: AiTranslateInput): Promise<AiTranslateResult>;
}
