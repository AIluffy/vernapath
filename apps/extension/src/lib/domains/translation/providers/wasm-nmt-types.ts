import type {
  TranslationLanguagePair,
  TranslationProviderState,
} from "~/lib/domains/translation-runtime/index.js";

export interface StoredWasmNmtRuntimeState {
  state: TranslationProviderState;
  initializedAt?: string;
  lastError?: string;
  supportedLanguagePairs: TranslationLanguagePair[];
  cachedLanguagePairs: TranslationLanguagePair[];
  loadedLanguagePairs?: TranslationLanguagePair[];
  pairErrors?: Record<string, string>;
  activePair?: TranslationLanguagePair;
  registryUrl: string;
  progress?: number;
  progressLabel?: string;
  updatedAt: string;
}

export interface TranslateBatchOptions {
  sourceLanguage?: string;
  targetLanguage: string;
}

export interface BergamotRegistryFile {
  name: string;
  size?: number;
  expectedSha256Hash?: string;
}

export type BergamotRegistryConfig = Record<string, unknown>;
export type BergamotRegistryFileMap = Record<
  string,
  BergamotRegistryFile | BergamotRegistryConfig | undefined
>;

export interface BergamotRegistryEntry {
  from: string;
  to: string;
  files: BergamotRegistryFileMap;
}

export interface BergamotRuntimeOptions {
  registryUrl: string;
  workerUrl: string;
  workerCallTimeoutMs?: number;
}

export type BergamotProgressHandler = (patch: Partial<StoredWasmNmtRuntimeState>) => Promise<void>;

export interface BergamotWorkerCallsite {
  message: string;
  stack?: string;
}

export interface BergamotPendingCall {
  accept: (value: unknown) => void;
  reject: (error: Error) => void;
  callsite: BergamotWorkerCallsite;
  timeoutId?: ReturnType<typeof setTimeout>;
}

export interface BergamotWorkerMessage {
  id: number;
  result?: unknown;
  error?: {
    message?: string;
    stack?: string;
    name?: string;
  };
}

export interface BergamotWorkerProxy {
  [method: string]: (...args: unknown[]) => Promise<unknown>;
}

export interface BergamotLoadedWorker {
  worker: Worker;
  exports: BergamotWorkerProxy;
}

export interface BergamotWorkerTranslationResponse {
  target?: {
    text?: string;
  };
}
