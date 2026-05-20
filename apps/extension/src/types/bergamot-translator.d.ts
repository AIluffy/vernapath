declare module "@browsermt/bergamot-translator/translator.js" {
  export interface BergamotTranslationRequest {
    from: string;
    to: string;
    text: string;
    html?: boolean;
    qualityScores?: boolean;
    priority?: number;
  }

  export interface BergamotTranslationResponse {
    request: BergamotTranslationRequest;
    target: {
      text: string;
    };
  }

  export interface BergamotModelRegistryEntry {
    from: string;
    to: string;
    files: Record<
      string,
      | {
          name: string;
          size?: number;
          expectedSha256Hash?: string;
        }
      | Record<string, unknown>
      | undefined
    >;
  }

  export class TranslatorBacking {
    constructor(options?: {
      cacheSize?: number;
      useNativeIntGemm?: boolean;
      downloadTimeout?: number;
      registryUrl?: string;
      workerUrl?: string;
      pivotLanguage?: string | null;
      onerror?: (error: Error) => void;
    });
    options: {
      cacheSize?: number;
      useNativeIntGemm?: boolean;
      downloadTimeout?: number;
      registryUrl?: string;
      workerUrl?: string;
      pivotLanguage?: string | null;
      onerror?: (error: Error) => void;
    };
    registryUrl: string;
    registry: Promise<BergamotModelRegistryEntry[]>;
    onerror: (error: Error) => void;
    loadModelRegistery(): Promise<BergamotModelRegistryEntry[]>;
    loadTranslationModel(
      pair: { from: string; to: string },
      options?: { signal?: AbortSignal },
    ): Promise<{
      model: ArrayBuffer;
      shortlist: ArrayBuffer | null;
      vocabs: ArrayBuffer[];
      qualityModel?: ArrayBuffer | null;
      config?: Record<string, unknown>;
    }>;
    fetch(url: string, checksum?: string, extra?: { signal?: AbortSignal }): Promise<ArrayBuffer>;
  }

  export class BatchTranslator {
    constructor(
      options?: {
        pivotLanguage?: string | null;
        registryUrl?: string;
        workerUrl?: string;
        downloadTimeout?: number;
        cacheSize?: number;
        useNativeIntGemm?: boolean;
        workers?: number;
        batchSize?: number;
      },
      backing?: TranslatorBacking,
    );
    translate(request: BergamotTranslationRequest): Promise<BergamotTranslationResponse>;
    remove(filter: (request: BergamotTranslationRequest) => boolean): void;
    delete(): Promise<void> | void;
  }

  export class LatencyOptimisedTranslator {
    constructor(
      options?: {
        pivotLanguage?: string | null;
        registryUrl?: string;
        workerUrl?: string;
        downloadTimeout?: number;
        cacheSize?: number;
        useNativeIntGemm?: boolean;
      },
      backing?: TranslatorBacking,
    );
    translate(request: BergamotTranslationRequest): Promise<BergamotTranslationResponse>;
    delete(): Promise<void> | void;
  }

  export class CancelledError extends Error {}
  export class SupersededError extends Error {}
}
