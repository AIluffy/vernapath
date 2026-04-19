import {
  BatchTranslator,
  LatencyOptimisedTranslator,
  TranslatorBacking,
} from "@browsermt/bergamot-translator/translator.js";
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

interface BergamotRegistryEntry {
  from: string;
  to: string;
  files: Record<string, BergamotRegistryFile | undefined>;
}

interface BergamotRuntimeOptions {
  registryUrl: string;
  workerUrl: string;
}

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

const DEFAULT_WASM_NMT_REGISTRY_URL = "https://bergamot.s3.amazonaws.com/models/index.json";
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

const inMemoryModelCache = new Map<string, ArrayBuffer>();
let runtimeState: StoredWasmNmtRuntimeState = createDefaultRuntimeState(
  DEFAULT_WASM_NMT_REGISTRY_URL,
);
let backingTask: Promise<ExtensionBergamotBacking> | null = null;
let interactiveTranslatorTask: Promise<LatencyOptimisedTranslator> | null = null;
let batchTranslatorTask: Promise<BatchTranslator> | null = null;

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

function isCuratedPair(from: string, to: string): boolean {
  return CURATED_MODEL_LANGUAGE_PAIRS.some(
    ([candidateFrom, candidateTo]) => candidateFrom === from && candidateTo === to,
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
  #registryUrl: string;

  #workerUrl: string;

  #loadedRegistry: Promise<BergamotRegistryEntry[]> | null = null;

  #onProgress?: (patch: Partial<StoredWasmNmtRuntimeState>) => Promise<void>;

  constructor(
    options: BergamotRuntimeOptions,
    onProgress?: (patch: Partial<StoredWasmNmtRuntimeState>) => Promise<void>,
  ) {
    super({
      registryUrl: options.registryUrl,
      cacheSize: 0,
      downloadTimeout: 60_000,
      pivotLanguage: "en",
    });

    this.#registryUrl = options.registryUrl;
    this.#workerUrl = options.workerUrl;
    this.#onProgress = onProgress;
  }

  async loadWorker(): Promise<BergamotLoadedWorker> {
    const worker = new Worker(this.#workerUrl, {
      type: "module",
    });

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
    if (this.#loadedRegistry) {
      return this.#loadedRegistry;
    }

    this.#loadedRegistry = (async () => {
      const response = await fetch(this.#registryUrl, {
        credentials: "omit",
      });
      if (!response.ok) {
        throw new Error(`Failed to load Bergamot registry from ${this.#registryUrl}.`);
      }

      const payload = (await response.json()) as unknown;
      const entries = resolveRegistryEntries(payload);
      await this.#onProgress?.({
        state: entries.length > 0 ? runtimeState.state : "unsupported",
        supportedLanguagePairs: dedupePairs(
          entries.map((entry) => normalizeSupportedPair({ source: entry.from, target: entry.to })),
        ),
        registryUrl: this.#registryUrl,
      });
      return entries;
    })();

    return this.#loadedRegistry;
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
        candidate[1] != null && typeof candidate[1].name === "string",
    );
    const buffers: Record<string, ArrayBuffer | null> = {};
    let completedParts = 0;

    await this.#onProgress?.({
      state: "downloading",
      activePair: normalizeSupportedPair({ source: pair.from, target: pair.to }),
      progress: 0,
      progressLabel: `Downloading Bergamot model for ${toDisplayLocale(pair.from)} -> ${toDisplayLocale(pair.to)}.`,
    });

    for (const [part, file] of parts) {
      const resolvedUrl = new URL(file.name, this.#registryUrl).toString();
      buffers[part] = await this.fetch(resolvedUrl, file.expectedSha256Hash, options);
      completedParts += 1;
      await this.#onProgress?.({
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
    await this.#onProgress?.({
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
      config:
        entry.files.config && typeof entry.files.config === "object"
          ? { ...entry.files.config }
          : undefined,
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

function getSingleTranslatorOptions(context?: TranslationProviderContext) {
  const options = resolveRuntimeOptions(context);
  return {
    registryUrl: options.registryUrl,
    pivotLanguage: "en",
    cacheSize: 64,
  };
}

function getBatchTranslatorOptions(context?: TranslationProviderContext) {
  const options = resolveRuntimeOptions(context);
  return {
    registryUrl: options.registryUrl,
    pivotLanguage: "en",
    cacheSize: 256,
    workers: 1,
    batchSize: 8,
  };
}

async function getInteractiveTranslator(
  context?: TranslationProviderContext,
): Promise<LatencyOptimisedTranslator> {
  if (!interactiveTranslatorTask) {
    interactiveTranslatorTask = getBacking(context).then(
      (backing) => new LatencyOptimisedTranslator(getSingleTranslatorOptions(context), backing),
    );
  }

  return interactiveTranslatorTask;
}

async function getBatchTranslator(context?: TranslationProviderContext): Promise<BatchTranslator> {
  if (!batchTranslatorTask) {
    batchTranslatorTask = getBacking(context).then(
      (backing) => new BatchTranslator(getBatchTranslatorOptions(context), backing),
    );
  }

  return batchTranslatorTask;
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

export async function clearRuntimeCaches(): Promise<StoredWasmNmtRuntimeState> {
  const [interactiveTranslator, batchTranslator] = await Promise.all([
    interactiveTranslatorTask,
    batchTranslatorTask,
  ]);
  await Promise.all([interactiveTranslator?.delete(), batchTranslator?.delete()]);
  interactiveTranslatorTask = null;
  batchTranslatorTask = null;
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
  await ensureRegistryLoaded(context);
  const pair = resolveModelPair(options.sourceLanguage, options.targetLanguage);
  if (!pair) {
    throw new Error(
      `WASM NMT does not support ${options.sourceLanguage ?? "auto"} -> ${options.targetLanguage}`,
    );
  }

  await persistRuntimeState({
    state: runtimeState.cachedLanguagePairs.some(
      (candidate) =>
        areLocalesEquivalent(candidate.source, pair.source) &&
        areLocalesEquivalent(candidate.target, pair.target),
    )
      ? "initializing"
      : "downloading",
    activePair: pair,
    progressLabel: `Loading Bergamot translation model for ${pair.source} -> ${pair.target}.`,
  });

  const translator = await getInteractiveTranslator(context);
  const result = await translator.translate({
    from: pair.source === "zh-CN" ? "zh" : pair.source,
    to: pair.target === "zh-CN" ? "zh" : pair.target,
    text,
    html: false,
    qualityScores: false,
  });

  await persistRuntimeState({
    state: "ready",
    initializedAt: runtimeState.initializedAt ?? new Date().toISOString(),
    cachedLanguagePairs: dedupePairs([...runtimeState.cachedLanguagePairs, pair]),
    activePair: pair,
    progress: undefined,
    progressLabel: undefined,
    lastError: undefined,
  });

  return result.target.text;
}

export async function translateBatch(
  texts: string[],
  options: TranslateBatchOptions,
  context?: TranslationProviderContext,
): Promise<string[]> {
  await ensureRegistryLoaded(context);
  const pair = resolveModelPair(options.sourceLanguage, options.targetLanguage);
  if (!pair) {
    throw new Error(
      `WASM NMT does not support ${options.sourceLanguage ?? "auto"} -> ${options.targetLanguage}`,
    );
  }

  await persistRuntimeState({
    state: runtimeState.cachedLanguagePairs.some(
      (candidate) =>
        areLocalesEquivalent(candidate.source, pair.source) &&
        areLocalesEquivalent(candidate.target, pair.target),
    )
      ? "initializing"
      : "downloading",
    activePair: pair,
    progressLabel: `Loading Bergamot batch translation model for ${pair.source} -> ${pair.target}.`,
  });

  const translator = await getBatchTranslator(context);
  const results = await Promise.all(
    texts.map((text, index) =>
      translator.translate({
        from: pair.source === "zh-CN" ? "zh" : pair.source,
        to: pair.target === "zh-CN" ? "zh" : pair.target,
        text,
        html: false,
        qualityScores: false,
        priority: index,
      }),
    ),
  );

  await persistRuntimeState({
    state: "ready",
    initializedAt: runtimeState.initializedAt ?? new Date().toISOString(),
    cachedLanguagePairs: dedupePairs([...runtimeState.cachedLanguagePairs, pair]),
    activePair: pair,
    progress: undefined,
    progressLabel: undefined,
    lastError: undefined,
  });

  return results.map((result) => result.target.text);
}
