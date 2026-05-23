import { TranslatorBacking } from "@browsermt/bergamot-translator/translator.js";
import { readCachedBuffer, writeCachedBuffer } from "./wasm-nmt-model-cache";
import {
  dedupePairs,
  dedupeRegistryEntries,
  getBergamotRegistryConfig,
  getBuiltInSupplementalRegistryEntries,
  isBergamotRegistryFile,
  normalizeSupportedPair,
  resolveRegistryEntries,
  toDisplayLocale,
} from "./wasm-nmt-registry";
import type {
  BergamotLoadedWorker,
  BergamotPendingCall,
  BergamotProgressHandler,
  BergamotRegistryEntry,
  BergamotRegistryFile,
  BergamotRuntimeOptions,
  BergamotWorkerMessage,
  BergamotWorkerProxy,
  BergamotWorkerTranslationResponse,
} from "./wasm-nmt-types";

const backingRegistryUrls = new WeakMap<object, string>();
const backingWorkerUrls = new WeakMap<object, string>();
const backingRegistryTasks = new WeakMap<object, Promise<BergamotRegistryEntry[]>>();
const backingProgressHandlers = new WeakMap<object, BergamotProgressHandler>();

function getBackingRegistryUrl(backing: TranslatorBacking): string {
  return backingRegistryUrls.get(backing) ?? backing.registryUrl ?? backing.options.registryUrl;
}

export function resolveWorkerUrl(): string {
  return browser.runtime.getURL("/vendor/bergamot/worker/translator-worker.js" as never);
}

export function parseBergamotWorkerResponses(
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

export class ExtensionBergamotBacking extends TranslatorBacking {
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
        ...(entries.length > 0 ? {} : { state: "unsupported" as const }),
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

    await backingProgressHandlers.get(this)?.({
      state: "initializing",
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
