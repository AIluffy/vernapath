import { TranslatorBacking } from "@browsermt/bergamot-translator/translator.js";
import { readCachedJson, writeCachedJson } from "~/lib/support/shared/json-resource-cache";
import { deleteCachedBuffer, readCachedBuffer, writeCachedBuffer } from "./wasm-nmt-model-cache";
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
const backingWorkerCallTimeouts = new WeakMap<object, number>();
const backingRegistryTasks = new WeakMap<object, Promise<BergamotRegistryEntry[]>>();
const backingProgressHandlers = new WeakMap<object, BergamotProgressHandler>();
const DEFAULT_WORKER_CALL_TIMEOUT_MS = 30_000;
const BERGAMOT_REGISTRY_CACHE_NAMESPACE = "translate:bergamot-registry:v1";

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
    backingWorkerCallTimeouts.set(
      this,
      options.workerCallTimeoutMs ?? DEFAULT_WORKER_CALL_TIMEOUT_MS,
    );
    if (onProgress) {
      backingProgressHandlers.set(this, onProgress);
    }
  }

  async loadWorker(): Promise<BergamotLoadedWorker> {
    const worker = new Worker(backingWorkerUrls.get(this) ?? resolveWorkerUrl());
    const workerCallTimeoutMs =
      backingWorkerCallTimeouts.get(this) ?? DEFAULT_WORKER_CALL_TIMEOUT_MS;

    let serial = 0;
    const pending = new Map<number, BergamotPendingCall>();

    const call = (name: string, ...args: unknown[]) =>
      new Promise<unknown>((accept, reject) => {
        const id = ++serial;
        const timeoutId =
          workerCallTimeoutMs > 0
            ? setTimeout(() => {
                pending.delete(id);
                reject(
                  new Error(
                    `Bergamot worker call ${name} timed out after ${workerCallTimeoutMs}ms.`,
                  ),
                );
              }, workerCallTimeoutMs)
            : undefined;
        pending.set(id, {
          accept,
          reject,
          callsite: {
            message: `${name}(${args.map((arg) => String(arg)).join(", ")})`,
            stack: new Error().stack,
          },
          timeoutId,
        });
        worker.postMessage({ id, name, args });
      });

    const settlePending = (error: Error) => {
      for (const request of pending.values()) {
        if (request.timeoutId) {
          clearTimeout(request.timeoutId);
        }
        request.reject(error);
      }
      pending.clear();
    };

    worker.addEventListener("message", ({ data }) => {
      const payload = data as BergamotWorkerMessage;
      if (!pending.has(payload.id)) {
        throw new Error(
          `Bergamot translator received a response for an unknown worker call ${payload.id}.`,
        );
      }

      const request = pending.get(payload.id)!;
      pending.delete(payload.id);
      if (request.timeoutId) {
        clearTimeout(request.timeoutId);
      }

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
      const error = event.error instanceof Error ? event.error : new Error(String(event.message));
      settlePending(error);
      this.onerror(error);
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
      let payload = await readCachedJson<unknown>(BERGAMOT_REGISTRY_CACHE_NAMESPACE, registryUrl);
      if (!payload) {
        const response = await fetch(registryUrl, {
          credentials: "omit",
        });
        if (!response.ok) {
          throw new Error(`Failed to load Bergamot registry from ${registryUrl}.`);
        }

        payload = (await response.json()) as unknown;
        await writeCachedJson(BERGAMOT_REGISTRY_CACHE_NAMESPACE, registryUrl, payload);
      }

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

    await Promise.all(
      parts.map(async ([part, file]) => {
        const resolvedUrl = new URL(file.name, getBackingRegistryUrl(this)).toString();
        buffers[part] = await this.fetch(resolvedUrl, file.expectedSha256Hash, {
          ...options,
          expectedSize: file.size,
        });
        completedParts += 1;
        await backingProgressHandlers.get(this)?.({
          state: "downloading",
          activePair: normalizeSupportedPair({ source: pair.from, target: pair.to }),
          progress: completedParts / parts.length,
          progressLabel: `Downloaded ${completedParts}/${parts.length} Bergamot model assets.`,
        });
      }),
    );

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
    checksum?: string,
    extra?: { signal?: AbortSignal; expectedSize?: number },
  ): Promise<ArrayBuffer> {
    const cached = await readCachedBuffer(url);
    if (cached) {
      try {
        await validateBergamotAsset(url, cached, {
          checksum,
          expectedSize: extra?.expectedSize,
        });
        return cached;
      } catch {
        await deleteCachedBuffer(url);
      }
    }

    const response = await fetch(url, {
      credentials: "omit",
      signal: extra?.signal,
    });
    if (!response.ok) {
      throw new Error(`Failed to download Bergamot asset from ${url}.`);
    }

    const buffer = await response.arrayBuffer();
    await validateBergamotAsset(url, buffer, {
      checksum,
      expectedSize: extra?.expectedSize,
    });
    await writeCachedBuffer(url, buffer);
    return buffer;
  }
}

async function validateBergamotAsset(
  url: string,
  buffer: ArrayBuffer,
  options: { checksum?: string; expectedSize?: number },
): Promise<void> {
  if (options.expectedSize && buffer.byteLength !== options.expectedSize) {
    throw new Error(
      `Bergamot asset ${url} has size ${buffer.byteLength}, expected ${options.expectedSize}.`,
    );
  }

  const expectedChecksum = options.checksum?.trim().toLowerCase();
  const digest = globalThis.crypto?.subtle?.digest;
  if (!expectedChecksum || !digest) {
    return;
  }

  const hash = await digest.call(globalThis.crypto.subtle, "SHA-256", buffer.slice(0));
  const actualChecksum = Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  if (actualChecksum !== expectedChecksum) {
    throw new Error(
      `Bergamot asset ${url} failed checksum verification: expected ${expectedChecksum}, received ${actualChecksum}.`,
    );
  }
}
