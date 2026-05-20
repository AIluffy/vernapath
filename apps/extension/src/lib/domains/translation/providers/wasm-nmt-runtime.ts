import { TranslatorBacking } from "@browsermt/bergamot-translator/translator.js";
import type {
  TranslationLanguagePair,
  TranslationProviderContext,
  TranslationProviderState,
} from "~/lib/domains/translation-runtime/index.js";
import {
  getStoredWasmNmtRuntimeState,
  setStoredWasmNmtRuntimeState,
} from "~/lib/platform/storage/state";
import {
  areLocalesEquivalent,
  matchLocaleLoose,
} from "~/lib/domains/language/normalization/locale-matcher";

export interface StoredWasmNmtRuntimeState {
  state: TranslationProviderState;
  initializedAt?: string;
  lastError?: string;
  supportedLanguagePairs: TranslationLanguagePair[];
  cachedLanguagePairs: TranslationLanguagePair[];
  activePair?: TranslationLanguagePair;
  registryUrl: string;
  progress?: number;
  progressLabel?: string;
  updatedAt: string;
}

interface TranslateBatchOptions {
  sourceLanguage?: string;
  targetLanguage: string;
}

interface BergamotRegistryFile {
  name: string;
  size?: number;
  expectedSha256Hash?: string;
}

type BergamotRegistryConfig = Record<string, unknown>;
type BergamotRegistryFileMap = Record<
  string,
  BergamotRegistryFile | BergamotRegistryConfig | undefined
>;

interface BergamotRegistryEntry {
  from: string;
  to: string;
  files: BergamotRegistryFileMap;
}

interface BergamotRuntimeOptions {
  registryUrl: string;
  workerUrl: string;
}

type BergamotProgressHandler = (patch: Partial<StoredWasmNmtRuntimeState>) => Promise<void>;

interface BergamotWorkerCallsite {
  message: string;
  stack?: string;
}

interface BergamotPendingCall {
  accept: (value: unknown) => void;
  reject: (error: Error) => void;
  callsite: BergamotWorkerCallsite;
}

interface BergamotWorkerMessage {
  id: number;
  result?: unknown;
  error?: {
    message?: string;
    stack?: string;
    name?: string;
  };
}

interface BergamotWorkerProxy {
  [method: string]: (...args: unknown[]) => Promise<unknown>;
}

interface BergamotLoadedWorker {
  worker: Worker;
  exports: BergamotWorkerProxy;
}

interface BergamotWorkerTranslationResponse {
  target?: {
    text?: string;
  };
}

const DEFAULT_WASM_NMT_REGISTRY_URL = "https://bergamot.s3.amazonaws.com/models/index.json";
const HUGGING_FACE_BERGAMOT_MODEL_BASE_URL =
  "https://huggingface.co/TiberiuCristianLeon/Bergamot/resolve/main";
const BERGAMOT_CACHE_NAMESPACE = "translate:bergamot-models:v1";
const CURATED_MODEL_LANGUAGE_PAIRS: Array<[string, string]> = [
  ["en", "zh"],
  ["zh", "en"],
  ["en", "ja"],
  ["ja", "en"],
  ["en", "de"],
  ["de", "en"],
  ["en", "fr"],
  ["fr", "en"],
  ["en", "es"],
  ["es", "en"],
];

const BASE_MEMORY_MODEL_CONFIG = {
  "bert-train-type-embeddings": true,
  "bert-type-vocab-size": 2,
  "dec-cell": "ssru",
  "dec-cell-base-depth": 2,
  "dec-cell-high-depth": 1,
  "dec-depth": 4,
  "dim-emb": 384,
  "dim-rnn": 1024,
  "enc-cell": "gru",
  "enc-cell-depth": 1,
  "enc-depth": 6,
  "enc-type": "bidirectional",
  "factors-combine": "sum",
  "factors-dim-emb": 0,
  "input-types": [],
  "layer-normalization": false,
  "lemma-dependency": "",
  "lemma-dim-emb": 0,
  "output-omit-bias": false,
  "right-left": false,
  skip: false,
  "transformer-aan-activation": "swish",
  "transformer-aan-depth": 2,
  "transformer-aan-nogate": false,
  "transformer-decoder-autoreg": "rnn",
  "transformer-decoder-dim-ffn": 0,
  "transformer-decoder-ffn-depth": 0,
  "transformer-dim-aan": 2048,
  "transformer-dim-ffn": 1536,
  "transformer-ffn-activation": "relu",
  "transformer-ffn-depth": 2,
  "transformer-guided-alignment-layer": "last",
  "transformer-heads": 8,
  "transformer-no-affine": false,
  "transformer-no-bias": false,
  "transformer-no-projection": false,
  "transformer-pool": false,
  "transformer-postprocess": "dan",
  "transformer-postprocess-emb": "d",
  "transformer-postprocess-top": "",
  "transformer-preprocess": "",
  "transformer-rnn-projection": false,
  "transformer-tied-layers": [],
  "transformer-train-position-embeddings": false,
  type: "transformer",
  ulr: false,
  "ulr-dim-emb": 0,
  "ulr-trainable-transformation": false,
  version: "v1.12.14 2d067af 2024-02-16 11:44:13 -0500",
} satisfies BergamotRegistryConfig;

const BUILT_IN_CHINESE_MODEL_CONFIGS: Record<string, BergamotRegistryConfig> = {
  enzh: {
    ...BASE_MEMORY_MODEL_CONFIG,
    "dim-vocabs": [32_000, 32_000],
    "tied-embeddings": true,
    "tied-embeddings-all": false,
    "tied-embeddings-src": false,
  },
  zhen: {
    ...BASE_MEMORY_MODEL_CONFIG,
    "dim-vocabs": [64_000, 64_000],
    "tied-embeddings": false,
    "tied-embeddings-all": true,
    "tied-embeddings-src": false,
  },
};

interface BuiltInChineseModelFile {
  file: string;
  size: number;
  hash: string;
}

const BUILT_IN_CHINESE_MODEL_FILES: Record<string, Record<string, BuiltInChineseModelFile>> = {
  enzh: {
    model: {
      file: "model.enzh.intgemm.alphas.bin",
      size: 43_849_787,
      hash: "4e5accc141373565ddc8fa1565bceaa8d0c3482a82cab8131c719ebcc6c2157c",
    },
    lex: {
      file: "lex.50.50.enzh.s2t.bin",
      size: 4_485_184,
      hash: "8575d8daa10e2dbff316dcdf8e1ce475357bcc2c92bdc63b736a2d5add22f681",
    },
    srcvocab: {
      file: "srcvocab.enzh.spm",
      size: 806_952,
      hash: "bd9b65504acc6d9726dd281f7defc2adb7c2c22d0688fe2f84697de25197c8c5",
    },
    trgvocab: {
      file: "trgvocab.enzh.spm",
      size: 772_004,
      hash: "aded6993c36e440284d11cec3f6b8aef9c0e43188a772d80be342a713adf223d",
    },
  },
  zhen: {
    model: {
      file: "model.zhen.intgemm.alphas.bin",
      size: 43_977_787,
      hash: "5cd149601802fc8a18124a1c1306144dbbedc058630c4ddb2d53aa76fa9c7c06",
    },
    lex: {
      file: "lex.50.50.zhen.s2t.bin",
      size: 9_219_192,
      hash: "8524dd4c93ffd7f0ae7be32f77a7c14fea7cdbbebe34ea6ad0ec368d5ddd8b13",
    },
    vocab: {
      file: "vocab.zhen.spm",
      size: 1_359_697,
      hash: "dff594318ab7d8b7b60b844ab98ebe6b932ae8045fab15235404c787715965b3",
    },
  },
};

const inMemoryModelCache = new Map<string, ArrayBuffer>();
let runtimeState: StoredWasmNmtRuntimeState = createDefaultRuntimeState(
  DEFAULT_WASM_NMT_REGISTRY_URL,
);
let backingTask: Promise<ExtensionBergamotBacking> | null = null;
let translationWorkerTask: Promise<BergamotLoadedWorker> | null = null;
const workerModelTasks = new Map<string, Promise<void>>();
const backingRegistryUrls = new WeakMap<object, string>();
const backingWorkerUrls = new WeakMap<object, string>();
const backingRegistryTasks = new WeakMap<object, Promise<BergamotRegistryEntry[]>>();
const backingProgressHandlers = new WeakMap<object, BergamotProgressHandler>();

function createDefaultRuntimeState(registryUrl: string): StoredWasmNmtRuntimeState {
  return {
    state: supportsWasmRuntime() ? "download-required" : "unsupported",
    supportedLanguagePairs: [],
    cachedLanguagePairs: [],
    registryUrl,
    updatedAt: new Date().toISOString(),
  };
}

function supportsWasmRuntime(): boolean {
  return (
    typeof WebAssembly !== "undefined" &&
    typeof TextEncoder !== "undefined" &&
    typeof TextDecoder !== "undefined" &&
    typeof URL !== "undefined"
  );
}

function normalizeRegistryUrl(registryUrl?: string): string {
  const normalizedRegistryUrl = registryUrl?.trim();
  return normalizedRegistryUrl || DEFAULT_WASM_NMT_REGISTRY_URL;
}

function getBackingRegistryUrl(backing: TranslatorBacking): string {
  return normalizeRegistryUrl(
    backingRegistryUrls.get(backing) ?? backing.registryUrl ?? backing.options.registryUrl,
  );
}

function toDisplayLocale(code: string): string {
  return code === "zh" ? "zh-CN" : code;
}

function toModelLocale(code: string | undefined, available: readonly string[]): string | null {
  if (!code) {
    return null;
  }

  const matched = matchLocaleLoose(
    code,
    available.flatMap((candidate) => [candidate, toDisplayLocale(candidate)]),
  );
  if (!matched) {
    return null;
  }

  return matched === "zh-CN" ? "zh" : matched;
}

function normalizeSupportedPair(pair: TranslationLanguagePair): TranslationLanguagePair {
  return {
    source: toDisplayLocale(pair.source),
    target: toDisplayLocale(pair.target),
  };
}

function toBergamotPair(pair: TranslationLanguagePair): { from: string; to: string } {
  return {
    from: pair.source === "zh-CN" ? "zh" : pair.source,
    to: pair.target === "zh-CN" ? "zh" : pair.target,
  };
}

function getBergamotPairKey(pair: { from: string; to: string }): string {
  return `${pair.from}->${pair.to}`;
}

function isCuratedPair(from: string, to: string): boolean {
  return CURATED_MODEL_LANGUAGE_PAIRS.some(
    ([candidateFrom, candidateTo]) => candidateFrom === from && candidateTo === to,
  );
}

function createHuggingFaceModelFile(
  modelId: string,
  file: BuiltInChineseModelFile,
): BergamotRegistryFile {
  return {
    name: `${HUGGING_FACE_BERGAMOT_MODEL_BASE_URL}/base-memory/${modelId}/${file.file}`,
    size: file.size,
    expectedSha256Hash: file.hash,
  };
}

function createBuiltInChineseRegistryEntry(
  modelId: string,
  from: string,
  to: string,
): BergamotRegistryEntry {
  const modelFiles = BUILT_IN_CHINESE_MODEL_FILES[modelId];
  const modelConfig = BUILT_IN_CHINESE_MODEL_CONFIGS[modelId];
  if (!modelFiles || !modelConfig) {
    throw new Error(`Missing built-in Bergamot model metadata for ${modelId}.`);
  }

  const files = Object.fromEntries(
    Object.entries(modelFiles).map(([part, file]) => [
      part,
      createHuggingFaceModelFile(modelId, file),
    ]),
  ) as BergamotRegistryFileMap;

  return {
    from,
    to,
    files: {
      ...files,
      config: modelConfig,
    },
  };
}

function getBuiltInSupplementalRegistryEntries(registryUrl: string): BergamotRegistryEntry[] {
  if (normalizeRegistryUrl(registryUrl) !== DEFAULT_WASM_NMT_REGISTRY_URL) {
    return [];
  }

  return [
    createBuiltInChineseRegistryEntry("enzh", "en", "zh"),
    createBuiltInChineseRegistryEntry("zhen", "zh", "en"),
  ];
}

function dedupeRegistryEntries(entries: readonly BergamotRegistryEntry[]): BergamotRegistryEntry[] {
  return entries.filter(
    (entry, index, collection) =>
      collection.findIndex(
        (candidate) => candidate.from === entry.from && candidate.to === entry.to,
      ) === index,
  );
}

function dedupePairs(pairs: readonly TranslationLanguagePair[]): TranslationLanguagePair[] {
  return pairs.filter(
    (pair, index, collection) =>
      collection.findIndex(
        (candidate) =>
          areLocalesEquivalent(candidate.source, pair.source) &&
          areLocalesEquivalent(candidate.target, pair.target),
      ) === index,
  );
}

function isPairCached(pair: TranslationLanguagePair): boolean {
  return runtimeState.cachedLanguagePairs.some(
    (candidate) =>
      areLocalesEquivalent(candidate.source, pair.source) &&
      areLocalesEquivalent(candidate.target, pair.target),
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function resolveWorkerUrl(): string {
  return browser.runtime.getURL("/vendor/bergamot/worker/translator-worker.js" as never);
}

async function persistRuntimeState(
  patch: Partial<StoredWasmNmtRuntimeState> = {},
): Promise<StoredWasmNmtRuntimeState> {
  runtimeState = {
    ...runtimeState,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  await setStoredWasmNmtRuntimeState(runtimeState);
  return runtimeState;
}

async function loadStoredRuntimeState(registryUrl = DEFAULT_WASM_NMT_REGISTRY_URL): Promise<void> {
  const storedState = await getStoredWasmNmtRuntimeState();
  if (!storedState) {
    runtimeState = createDefaultRuntimeState(registryUrl);
    return;
  }

  runtimeState = {
    ...storedState,
    state: supportsWasmRuntime() ? storedState.state : "unsupported",
    registryUrl: normalizeRegistryUrl(storedState.registryUrl || registryUrl),
    supportedLanguagePairs: dedupePairs(storedState.supportedLanguagePairs ?? []),
    cachedLanguagePairs: dedupePairs(storedState.cachedLanguagePairs ?? []),
    updatedAt: storedState.updatedAt ?? new Date().toISOString(),
  };
}

function resolveRuntimeOptions(context?: TranslationProviderContext): BergamotRuntimeOptions {
  return {
    registryUrl: normalizeRegistryUrl(context?.registryUrl),
    workerUrl: resolveWorkerUrl(),
  };
}

async function getCacheStorage(): Promise<Cache | null> {
  if (typeof caches === "undefined") {
    return null;
  }

  return caches.open(BERGAMOT_CACHE_NAMESPACE);
}

async function readCachedBuffer(url: string): Promise<ArrayBuffer | null> {
  const cache = await getCacheStorage();
  if (cache) {
    const cached = await cache.match(url);
    if (cached) {
      return cached.arrayBuffer();
    }
  }

  return inMemoryModelCache.get(url) ?? null;
}

async function writeCachedBuffer(url: string, buffer: ArrayBuffer): Promise<void> {
  const cache = await getCacheStorage();
  if (cache) {
    await cache.put(url, new Response(buffer.slice(0)));
    return;
  }

  inMemoryModelCache.set(url, buffer);
}

async function clearCachedBuffers(): Promise<void> {
  const cache = await getCacheStorage();
  if (cache) {
    const requests = await cache.keys();
    await Promise.all(requests.map((request) => cache.delete(request)));
  }

  inMemoryModelCache.clear();
}

function isBergamotRegistryFile(value: unknown): value is BergamotRegistryFile {
  return Boolean(
    value && typeof value === "object" && typeof (value as BergamotRegistryFile).name === "string",
  );
}

function getBergamotRegistryConfig(
  files: BergamotRegistryFileMap,
): BergamotRegistryConfig | undefined {
  const config = files.config;
  if (!config || isBergamotRegistryFile(config) || typeof config !== "object") {
    return undefined;
  }

  return { ...config };
}

function resolveRegistryEntries(payload: unknown): BergamotRegistryEntry[] {
  if (Array.isArray(payload)) {
    return payload
      .filter(
        (entry): entry is BergamotRegistryEntry =>
          typeof entry === "object" &&
          entry !== null &&
          typeof (entry as BergamotRegistryEntry).from === "string" &&
          typeof (entry as BergamotRegistryEntry).to === "string" &&
          typeof (entry as BergamotRegistryEntry).files === "object",
      )
      .filter((entry) => isCuratedPair(entry.from, entry.to));
  }

  if (!payload || typeof payload !== "object") {
    return [];
  }

  return Object.entries(payload as Record<string, BergamotRegistryEntry["files"]>)
    .map(([key, files]) => ({
      from: key.slice(0, 2),
      to: key.slice(2, 4),
      files,
    }))
    .filter((entry) => isCuratedPair(entry.from, entry.to));
}

class ExtensionBergamotBacking extends TranslatorBacking {
  constructor(options: BergamotRuntimeOptions, onProgress?: BergamotProgressHandler) {
    super({
      registryUrl: options.registryUrl,
      cacheSize: 0,
      downloadTimeout: 60_000,
      pivotLanguage: "en",
    });

    backingRegistryUrls.set(this, options.registryUrl);
    backingWorkerUrls.set(this, options.workerUrl);
    if (onProgress) {
      backingProgressHandlers.set(this, onProgress);
    }
  }

  async loadWorker(): Promise<BergamotLoadedWorker> {
    const worker = new Worker(backingWorkerUrls.get(this) ?? resolveWorkerUrl());

    let serial = 0;
    const pending = new Map<number, BergamotPendingCall>();

    const call = (name: string, ...args: unknown[]) =>
      new Promise<unknown>((accept, reject) => {
        const id = ++serial;
        pending.set(id, {
          accept,
          reject,
          callsite: {
            message: `${name}(${args.map((arg) => String(arg)).join(", ")})`,
            stack: new Error().stack,
          },
        });
        worker.postMessage({ id, name, args });
      });

    worker.addEventListener("message", ({ data }) => {
      const payload = data as BergamotWorkerMessage;
      if (!pending.has(payload.id)) {
        throw new Error(
          `Bergamot translator received a response for an unknown worker call ${payload.id}.`,
        );
      }

      const request = pending.get(payload.id)!;
      pending.delete(payload.id);

      if (payload.error) {
        request.reject(
          Object.assign(new Error(), payload.error, {
            message:
              (payload.error.message ?? "Unknown Bergamot worker error") +
              ` (response to ${request.callsite.message})`,
            stack: payload.error.stack
              ? `${payload.error.stack}\n${request.callsite.stack ?? ""}`.trim()
              : request.callsite.stack,
          }),
        );
        return;
      }

      request.accept(payload.result);
    });

    worker.addEventListener("error", (event) => {
      this.onerror(event.error instanceof Error ? event.error : new Error(String(event.message)));
    });

    await call("initialize", this.options);

    const exports = new Proxy(
      {},
      {
        get(_target, name) {
          if (name === "then") {
            return undefined;
          }

          return (...args: unknown[]) => call(String(name), ...args);
        },
      },
    ) as BergamotWorkerProxy;

    return { worker, exports };
  }

  async loadModelRegistery(): Promise<BergamotRegistryEntry[]> {
    const cachedRegistry = backingRegistryTasks.get(this);
    if (cachedRegistry) {
      return cachedRegistry;
    }

    const loadedRegistry = (async () => {
      const registryUrl = getBackingRegistryUrl(this);
      const response = await fetch(registryUrl, {
        credentials: "omit",
      });
      if (!response.ok) {
        throw new Error(`Failed to load Bergamot registry from ${registryUrl}.`);
      }

      const payload = (await response.json()) as unknown;
      const entries = dedupeRegistryEntries([
        ...resolveRegistryEntries(payload),
        ...getBuiltInSupplementalRegistryEntries(registryUrl),
      ]);
      await backingProgressHandlers.get(this)?.({
        state: entries.length > 0 ? runtimeState.state : "unsupported",
        supportedLanguagePairs: dedupePairs(
          entries.map((entry) => normalizeSupportedPair({ source: entry.from, target: entry.to })),
        ),
        registryUrl,
      });
      return entries;
    })();
    backingRegistryTasks.set(this, loadedRegistry);

    return loadedRegistry;
  }

  async loadTranslationModel(
    pair: { from: string; to: string },
    options?: { signal?: AbortSignal },
  ): Promise<{
    model: ArrayBuffer;
    shortlist: ArrayBuffer | null;
    vocabs: ArrayBuffer[];
    qualityModel?: ArrayBuffer | null;
    config?: Record<string, unknown>;
  }> {
    const entries = await this.loadModelRegistery();
    const entry = entries.find(
      (candidate) => candidate.from === pair.from && candidate.to === pair.to,
    );
    if (!entry) {
      throw new Error(`No Bergamot model is available for ${pair.from} -> ${pair.to}.`);
    }

    const parts = Object.entries(entry.files).filter(
      (candidate): candidate is [string, BergamotRegistryFile] =>
        isBergamotRegistryFile(candidate[1]),
    );
    const buffers: Record<string, ArrayBuffer | null> = {};
    let completedParts = 0;

    await backingProgressHandlers.get(this)?.({
      state: "downloading",
      activePair: normalizeSupportedPair({ source: pair.from, target: pair.to }),
      progress: 0,
      progressLabel: `Downloading Bergamot model for ${toDisplayLocale(pair.from)} -> ${toDisplayLocale(pair.to)}.`,
    });

    for (const [part, file] of parts) {
      const resolvedUrl = new URL(file.name, getBackingRegistryUrl(this)).toString();
      buffers[part] = await this.fetch(resolvedUrl, file.expectedSha256Hash, options);
      completedParts += 1;
      await backingProgressHandlers.get(this)?.({
        state: "downloading",
        activePair: normalizeSupportedPair({ source: pair.from, target: pair.to }),
        progress: completedParts / parts.length,
        progressLabel: `Downloaded ${completedParts}/${parts.length} Bergamot model assets.`,
      });
    }

    const vocabs: ArrayBuffer[] =
      buffers.vocab != null
        ? [buffers.vocab]
        : buffers.srcvocab != null && buffers.trgvocab != null
          ? [buffers.srcvocab, buffers.trgvocab]
          : [];
    if (vocabs.length === 0) {
      throw new Error(`No vocab files were available for ${pair.from} -> ${pair.to}.`);
    }

    const model = buffers.model;
    if (!model) {
      throw new Error(`No model file was available for ${pair.from} -> ${pair.to}.`);
    }

    const nextCachedPairs = dedupePairs([
      ...runtimeState.cachedLanguagePairs,
      normalizeSupportedPair({ source: pair.from, target: pair.to }),
    ]);
    await backingProgressHandlers.get(this)?.({
      state: "initializing",
      cachedLanguagePairs: nextCachedPairs,
      activePair: normalizeSupportedPair({ source: pair.from, target: pair.to }),
      progress: undefined,
      progressLabel: `Initializing Bergamot model for ${toDisplayLocale(pair.from)} -> ${toDisplayLocale(pair.to)}.`,
    });

    return {
      model,
      shortlist: buffers.lex ?? null,
      vocabs,
      qualityModel: buffers.qualityModel ?? null,
      config: getBergamotRegistryConfig(entry.files),
    };
  }

  async fetch(
    url: string,
    _checksum?: string,
    extra?: { signal?: AbortSignal },
  ): Promise<ArrayBuffer> {
    const cached = await readCachedBuffer(url);
    if (cached) {
      return cached;
    }

    const response = await fetch(url, {
      credentials: "omit",
      signal: extra?.signal,
    });
    if (!response.ok) {
      throw new Error(`Failed to download Bergamot asset from ${url}.`);
    }

    const buffer = await response.arrayBuffer();
    await writeCachedBuffer(url, buffer);
    return buffer;
  }
}

async function getBacking(context?: TranslationProviderContext): Promise<ExtensionBergamotBacking> {
  const options = resolveRuntimeOptions(context);
  if (!backingTask || runtimeState.registryUrl !== options.registryUrl) {
    void translationWorkerTask?.then(({ worker }) => worker.terminate()).catch(() => undefined);
    translationWorkerTask = null;
    workerModelTasks.clear();
    backingTask = (async () => {
      await loadStoredRuntimeState(options.registryUrl);
      return new ExtensionBergamotBacking(options, async (patch) => {
        await persistRuntimeState({
          ...patch,
          registryUrl: options.registryUrl,
          supportedLanguagePairs:
            patch.supportedLanguagePairs ?? runtimeState.supportedLanguagePairs,
          cachedLanguagePairs: patch.cachedLanguagePairs ?? runtimeState.cachedLanguagePairs,
        });
      });
    })();
  }

  return backingTask;
}

async function getTranslationWorker(
  context?: TranslationProviderContext,
): Promise<BergamotLoadedWorker> {
  translationWorkerTask ??= getBacking(context).then((backing) => backing.loadWorker());
  return translationWorkerTask;
}

async function ensureWorkerTranslationModel(
  pair: { from: string; to: string },
  context?: TranslationProviderContext,
): Promise<void> {
  const key = getBergamotPairKey(pair);
  const existingTask = workerModelTasks.get(key);
  if (existingTask) {
    return existingTask;
  }

  const task = (async () => {
    const [backing, loadedWorker] = await Promise.all([
      getBacking(context),
      getTranslationWorker(context),
    ]);
    const hasTranslationModel = await loadedWorker.exports.hasTranslationModel(pair);
    if (hasTranslationModel) {
      return;
    }

    const buffers = await backing.loadTranslationModel(pair);
    await loadedWorker.exports.loadTranslationModel(pair, buffers);
  })();
  workerModelTasks.set(key, task);

  try {
    await task;
  } catch (error: unknown) {
    workerModelTasks.delete(key);
    throw error;
  }
}

function parseBergamotWorkerResponses(
  responses: unknown,
  fallbackTexts: readonly string[],
): string[] {
  if (!Array.isArray(responses)) {
    throw new Error("Bergamot worker returned an invalid translation response.");
  }

  return fallbackTexts.map((text, index) => {
    const response = responses[index] as BergamotWorkerTranslationResponse | undefined;
    return response?.target?.text ?? text;
  });
}

async function translateWithWorker(
  texts: readonly string[],
  pair: TranslationLanguagePair,
  context?: TranslationProviderContext,
): Promise<string[]> {
  const bergamotPair = toBergamotPair(pair);
  await ensureWorkerTranslationModel(bergamotPair, context);
  const loadedWorker = await getTranslationWorker(context);
  const responses = await loadedWorker.exports.translate({
    models: [bergamotPair],
    texts: texts.map((text) => ({
      text,
      html: false,
      qualityScores: false,
    })),
  });

  return parseBergamotWorkerResponses(responses, texts);
}

async function ensureRegistryLoaded(
  context?: TranslationProviderContext,
): Promise<StoredWasmNmtRuntimeState> {
  await loadStoredRuntimeState(normalizeRegistryUrl(context?.registryUrl));
  if (!supportsWasmRuntime()) {
    return persistRuntimeState({
      state: "unsupported",
      registryUrl: normalizeRegistryUrl(context?.registryUrl),
      supportedLanguagePairs: [],
      cachedLanguagePairs: [],
    });
  }

  const backing = await getBacking(context);
  const entries = await backing.loadModelRegistery();
  return persistRuntimeState({
    state:
      runtimeState.cachedLanguagePairs.length > 0
        ? "ready"
        : entries.length > 0
          ? "download-required"
          : "unsupported",
    supportedLanguagePairs: dedupePairs(
      entries.map((entry) => normalizeSupportedPair({ source: entry.from, target: entry.to })),
    ),
    registryUrl: normalizeRegistryUrl(context?.registryUrl),
  });
}

function resolveModelPair(
  sourceLanguage: string | undefined,
  targetLanguage: string,
): TranslationLanguagePair | null {
  const availableSources = Array.from(
    new Set(runtimeState.supportedLanguagePairs.map((pair) => pair.source)),
  );
  const availableTargets = Array.from(
    new Set(runtimeState.supportedLanguagePairs.map((pair) => pair.target)),
  );
  const resolvedTarget = toModelLocale(targetLanguage, availableTargets);
  if (!resolvedTarget) {
    return null;
  }

  if (!sourceLanguage || sourceLanguage === "auto") {
    const matchingTargetPair = runtimeState.supportedLanguagePairs.find((pair) =>
      areLocalesEquivalent(pair.target, toDisplayLocale(resolvedTarget)),
    );
    return matchingTargetPair
      ? {
          source: matchingTargetPair.source,
          target: toDisplayLocale(resolvedTarget),
        }
      : null;
  }

  const resolvedSource = toModelLocale(sourceLanguage, availableSources);
  if (!resolvedSource) {
    return null;
  }

  const exactPair = runtimeState.supportedLanguagePairs.find(
    (pair) =>
      areLocalesEquivalent(pair.source, toDisplayLocale(resolvedSource)) &&
      areLocalesEquivalent(pair.target, toDisplayLocale(resolvedTarget)),
  );
  if (!exactPair) {
    return null;
  }

  return {
    source: toDisplayLocale(resolvedSource),
    target: toDisplayLocale(resolvedTarget),
  };
}

async function resolveRuntimePair(
  options: TranslateBatchOptions,
  context?: TranslationProviderContext,
): Promise<TranslationLanguagePair> {
  await ensureRegistryLoaded(context);
  const pair = resolveModelPair(options.sourceLanguage, options.targetLanguage);
  if (!pair) {
    throw new Error(
      `WASM NMT does not support ${options.sourceLanguage ?? "auto"} -> ${options.targetLanguage}`,
    );
  }

  return pair;
}

async function persistRuntimeError(
  error: unknown,
  activePair?: TranslationLanguagePair,
): Promise<StoredWasmNmtRuntimeState> {
  return persistRuntimeState({
    state: "error",
    activePair,
    lastError: getErrorMessage(error),
    progress: undefined,
    progressLabel: undefined,
  });
}

async function markPairReady(pair: TranslationLanguagePair): Promise<StoredWasmNmtRuntimeState> {
  return persistRuntimeState({
    state: "ready",
    initializedAt: runtimeState.initializedAt ?? new Date().toISOString(),
    cachedLanguagePairs: dedupePairs([...runtimeState.cachedLanguagePairs, pair]),
    activePair: pair,
    progress: undefined,
    progressLabel: undefined,
    lastError: undefined,
  });
}

async function preparePairForTranslation(
  pair: TranslationLanguagePair,
  progressLabel: string,
): Promise<void> {
  await persistRuntimeState({
    state: isPairCached(pair) ? "initializing" : "downloading",
    activePair: pair,
    progress: isPairCached(pair) ? undefined : 0,
    progressLabel,
  });
}

export async function getRuntimeState(
  context?: TranslationProviderContext,
): Promise<StoredWasmNmtRuntimeState> {
  return ensureRegistryLoaded(context);
}

export async function ensureInitialized(
  context?: TranslationProviderContext,
): Promise<StoredWasmNmtRuntimeState> {
  const registryState = await ensureRegistryLoaded(context);
  if (registryState.state === "unsupported") {
    return registryState;
  }

  if (context?.targetLanguage) {
    return preloadLanguagePair(
      {
        sourceLanguage: context.sourceLanguage,
        targetLanguage: context.targetLanguage,
      },
      context,
    );
  }

  await getBacking(context);
  return persistRuntimeState({
    state: runtimeState.cachedLanguagePairs.length > 0 ? "ready" : "download-required",
    progress: undefined,
    progressLabel: undefined,
  });
}

export async function supportsPair(
  sourceLanguage: string | undefined,
  targetLanguage: string,
  context?: TranslationProviderContext,
): Promise<boolean> {
  await ensureRegistryLoaded(context);
  return resolveModelPair(sourceLanguage, targetLanguage) !== null;
}

export async function preloadLanguagePair(
  options: TranslateBatchOptions,
  context?: TranslationProviderContext,
): Promise<StoredWasmNmtRuntimeState> {
  let pair: TranslationLanguagePair | undefined;
  try {
    pair = await resolveRuntimePair(options, context);
    await preparePairForTranslation(
      pair,
      `Loading Bergamot model assets for ${pair.source} -> ${pair.target}.`,
    );

    if (!isPairCached(pair)) {
      const backing = await getBacking(context);
      await backing.loadTranslationModel(toBergamotPair(pair));
    }

    return markPairReady(pair);
  } catch (error: unknown) {
    await persistRuntimeError(error, pair);
    throw error;
  }
}

export async function clearRuntimeCaches(): Promise<StoredWasmNmtRuntimeState> {
  const loadedWorker = await translationWorkerTask?.catch(() => null);
  loadedWorker?.worker.terminate();
  translationWorkerTask = null;
  workerModelTasks.clear();
  backingTask = null;
  await clearCachedBuffers();
  return persistRuntimeState({
    state: supportsWasmRuntime() ? "download-required" : "unsupported",
    cachedLanguagePairs: [],
    activePair: undefined,
    progress: undefined,
    progressLabel: undefined,
  });
}

export async function translateText(
  text: string,
  options: TranslateBatchOptions,
  context?: TranslationProviderContext,
): Promise<string> {
  let pair: TranslationLanguagePair | undefined;
  try {
    pair = await resolveRuntimePair(options, context);
    await preparePairForTranslation(
      pair,
      `Loading Bergamot translation model for ${pair.source} -> ${pair.target}.`,
    );

    const [translatedText] = await translateWithWorker([text], pair, context);

    await markPairReady(pair);
    return translatedText ?? text;
  } catch (error: unknown) {
    await persistRuntimeError(error, pair);
    throw error;
  }
}

export async function translateBatch(
  texts: string[],
  options: TranslateBatchOptions,
  context?: TranslationProviderContext,
): Promise<string[]> {
  let pair: TranslationLanguagePair | undefined;
  try {
    pair = await resolveRuntimePair(options, context);
    await preparePairForTranslation(
      pair,
      `Loading Bergamot batch translation model for ${pair.source} -> ${pair.target}.`,
    );

    const translatedTexts = await translateWithWorker(texts, pair, context);

    await markPairReady(pair);
    return translatedTexts;
  } catch (error: unknown) {
    await persistRuntimeError(error, pair);
    throw error;
  }
}
