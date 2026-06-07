import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const storageMock = vi.hoisted(() => ({
  state: null as unknown,
  getStoredWasmNmtRuntimeState: vi.fn(async () => storageMock.state),
  setStoredWasmNmtRuntimeState: vi.fn(async (state: unknown) => {
    storageMock.state = state;
    return { wasmNmtRuntimeState: state };
  }),
}));

const workerMock = vi.hoisted(() => ({
  constructorOptions: [] as unknown[],
  messages: [] as string[],
}));

vi.mock("@browsermt/bergamot-translator/translator.js", () => ({
  TranslatorBacking: class {
    options: Record<string, unknown>;

    constructor(options: Record<string, unknown> = {}) {
      this.options = options;
      void (this as { loadModelRegistery?: () => Promise<unknown> }).loadModelRegistery?.();
    }
  },
  BatchTranslator: class {},
  LatencyOptimisedTranslator: class {
    backing: { loadWorker: () => Promise<unknown> };

    constructor(
      _options: Record<string, unknown>,
      backing: { loadWorker: () => Promise<unknown> },
    ) {
      this.backing = backing;
    }

    async translate(request: { text: string }) {
      await this.backing.loadWorker();
      return {
        request,
        target: {
          text: `translated:${request.text}`,
        },
      };
    }
  },
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredWasmNmtRuntimeState: storageMock.getStoredWasmNmtRuntimeState,
  setStoredWasmNmtRuntimeState: storageMock.setStoredWasmNmtRuntimeState,
}));

function installBrowserRuntime(): void {
  vi.stubGlobal("browser", {
    runtime: {
      getURL: (path: string) => `chrome-extension://test${path}`,
    },
  });
}

function installRegistryFetch(
  options: {
    includeRegistryJapanese?: boolean;
    includeRegistryKorean?: boolean;
    modelHash?: string;
  } = {},
): void {
  const createRegistryFiles = (modelId: string) => ({
    model: {
      name: `https://example.com/${modelId}/model.bin`,
      expectedSha256Hash: options.modelHash,
    },
    vocab: { name: `https://example.com/${modelId}/vocab.spm` },
    lex: { name: `https://example.com/${modelId}/lex.bin` },
  });

  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) => {
      const href = String(url);
      if (href.endsWith("index.json")) {
        return {
          ok: true,
          json: async () => ({
            ende: createRegistryFiles("ende"),
            ...(options.includeRegistryJapanese ? { enja: createRegistryFiles("enja") } : {}),
            ...(options.includeRegistryKorean ? { enko: createRegistryFiles("enko") } : {}),
            enit: createRegistryFiles("enit"),
            iten: createRegistryFiles("iten"),
            enxx: createRegistryFiles("enxx"),
          }),
        };
      }

      return {
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(8),
      };
    }),
  );
}

function createWorkerResult(name: string, args: unknown[]): unknown {
  if (name === "hasTranslationModel") {
    return false;
  }

  if (name === "translate") {
    const input = args[0] as { texts?: Array<{ text: string }> };
    return (input.texts ?? []).map(({ text }) => ({
      target: {
        text: `translated:${text}`,
      },
    }));
  }

  return undefined;
}

function installWorkerRuntime(): void {
  class FakeWorker {
    listeners = new Map<
      string,
      (event: { data?: unknown; error?: unknown; message?: string }) => void
    >();

    constructor(_url: string, options?: unknown) {
      workerMock.constructorOptions.push(options);
    }

    addEventListener(
      eventName: string,
      listener: (event: { data?: unknown; error?: unknown; message?: string }) => void,
    ) {
      this.listeners.set(eventName, listener);
    }

    postMessage(message: { id: number; name: string; args: unknown[] }) {
      workerMock.messages.push(message.name);
      this.listeners.get("message")?.({
        data: {
          id: message.id,
          result: createWorkerResult(message.name, message.args),
        },
      });
    }
  }

  vi.stubGlobal("Worker", FakeWorker);
}

function installHangingWorkerRuntime(): void {
  class FakeWorker {
    listeners = new Map<
      string,
      (event: { data?: unknown; error?: unknown; message?: string }) => void
    >();

    constructor(_url: string, options?: unknown) {
      workerMock.constructorOptions.push(options);
    }

    addEventListener(
      eventName: string,
      listener: (event: { data?: unknown; error?: unknown; message?: string }) => void,
    ) {
      this.listeners.set(eventName, listener);
    }

    postMessage(message: { id: number; name: string }) {
      workerMock.messages.push(message.name);
    }
  }

  vi.stubGlobal("Worker", FakeWorker);
}

function installFailingWorkerRuntime(): void {
  class FakeWorker {
    listeners = new Map<
      string,
      (event: { data?: unknown; error?: unknown; message?: string }) => void
    >();

    constructor(_url: string, options?: unknown) {
      workerMock.constructorOptions.push(options);
    }

    addEventListener(
      eventName: string,
      listener: (event: { data?: unknown; error?: unknown; message?: string }) => void,
    ) {
      this.listeners.set(eventName, listener);
    }

    postMessage(message: { id: number }) {
      workerMock.messages.push("failing-call");
      this.listeners.get("message")?.({
        data: {
          id: message.id,
          error: {
            message: "Worker initialization failed",
          },
        },
      });
    }
  }

  vi.stubGlobal("Worker", FakeWorker);
}

function createTimeout(ms: number): Promise<"timeout"> {
  return new Promise((resolve) => {
    setTimeout(() => resolve("timeout"), ms);
  });
}

async function expectSettles<T>(promise: Promise<T>, ms = 50): Promise<T> {
  const result = await Promise.race([promise, createTimeout(ms)]);
  expect(result).not.toBe("timeout");
  return result as T;
}

describe("wasm nmt runtime", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    storageMock.state = null;
    workerMock.constructorOptions = [];
    workerMock.messages = [];
    vi.stubGlobal("crypto", undefined);
    installBrowserRuntime();
    installRegistryFetch();
  });

  it("supports en to zh-CN through the built-in Bergamot Chinese supplement", async () => {
    const { getRuntimeState, supportsPair } = await import("../wasm-nmt-runtime");

    await expect(supportsPair("en", "zh-CN")).resolves.toBe(true);

    const state = await getRuntimeState();
    expect(state.supportedLanguagePairs).toContainEqual({
      source: "en",
      target: "zh-CN",
    });
  });

  it("supports en to ja through the built-in Bergamot Japanese supplement when the default registry omits it", async () => {
    const { getRuntimeState, supportsPair } = await import("../wasm-nmt-runtime");

    await expect(supportsPair("en", "ja")).resolves.toBe(true);

    const state = await getRuntimeState();
    expect(state.supportedLanguagePairs).toContainEqual({
      source: "en",
      target: "ja",
    });
  });

  it("supports latest popup-enumerated Hugging Face supplements omitted by the default registry", async () => {
    const { supportsPair } = await import("../wasm-nmt-runtime");

    await expect(supportsPair("ja", "en")).resolves.toBe(true);
    await expect(supportsPair("en", "ko")).resolves.toBe(true);
    await expect(supportsPair("ko", "en")).resolves.toBe(true);
  });

  it("preloads the built-in Bergamot Japanese supplement assets", async () => {
    installWorkerRuntime();
    const { preloadLanguagePair } = await import("../wasm-nmt-runtime");

    await expect(
      preloadLanguagePair({
        sourceLanguage: "en",
        targetLanguage: "ja",
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        state: "ready",
        loadedLanguagePairs: expect.arrayContaining([{ source: "en", target: "ja" }]),
      }),
    );

    const requestedUrls = (
      globalThis.fetch as unknown as { mock: { calls: Array<[string | URL]> } }
    ).mock.calls.map(([url]) => String(url));
    expect(requestedUrls).toEqual(
      expect.arrayContaining([
        expect.stringContaining("/base-memory/enja/model.enja.intgemm.alphas.bin"),
        expect.stringContaining("/base-memory/enja/lex.50.50.enja.s2t.bin"),
        expect.stringContaining("/base-memory/enja/srcvocab.enja.spm"),
        expect.stringContaining("/base-memory/enja/trgvocab.enja.spm"),
      ]),
    );
  });

  it("supports popup-enumerated Bergamot registry pairs beyond the curated defaults", async () => {
    installRegistryFetch({ includeRegistryJapanese: true, includeRegistryKorean: true });
    const { supportsPair } = await import("../wasm-nmt-runtime");

    await expect(supportsPair("en", "ja")).resolves.toBe(true);
    await expect(supportsPair("en", "it")).resolves.toBe(true);
    await expect(supportsPair("it", "en")).resolves.toBe(true);
  });

  it("filters Bergamot registry pairs outside the popup language enumeration", async () => {
    const { getRuntimeState, supportsPair } = await import("../wasm-nmt-runtime");

    await expect(supportsPair("en", "xx")).resolves.toBe(false);

    const state = await getRuntimeState();
    expect(state.supportedLanguagePairs).not.toContainEqual({
      source: "en",
      target: "xx",
    });
  });

  it("starts the Bergamot worker as a classic worker for importScripts support", async () => {
    installWorkerRuntime();
    const { translateText } = await import("../wasm-nmt-runtime");

    await expect(
      translateText("hello", {
        sourceLanguage: "en",
        targetLanguage: "de",
      }),
    ).resolves.toBe("translated:hello");

    expect(workerMock.constructorOptions).toEqual([undefined]);
  });

  it("preloads the selected pair into the Bergamot worker before reporting it ready", async () => {
    installWorkerRuntime();
    const { getRuntimeState, preloadLanguagePair } = await import("../wasm-nmt-runtime");

    await expect(
      preloadLanguagePair({
        sourceLanguage: "en",
        targetLanguage: "de",
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        state: "ready",
        cachedLanguagePairs: expect.arrayContaining([{ source: "en", target: "de" }]),
        loadedLanguagePairs: expect.arrayContaining([{ source: "en", target: "de" }]),
      }),
    );

    expect(workerMock.messages).toEqual(
      expect.arrayContaining(["initialize", "hasTranslationModel", "loadTranslationModel"]),
    );
    await expect(getRuntimeState()).resolves.toEqual(
      expect.objectContaining({
        loadedLanguagePairs: expect.arrayContaining([{ source: "en", target: "de" }]),
      }),
    );
  });

  it("does not reuse cached or loaded pairs from a different registry", async () => {
    storageMock.state = {
      state: "ready",
      supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
      cachedLanguagePairs: [{ source: "en", target: "zh-CN" }],
      loadedLanguagePairs: [{ source: "en", target: "zh-CN" }],
      registryUrl: "https://old.example.test/index.json",
      updatedAt: "2026-05-20T00:00:00.000Z",
    };
    const { getRuntimeState } = await import("../wasm-nmt-runtime");

    await expect(
      getRuntimeState({
        registryUrl: "https://new.example.test/index.json",
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        registryUrl: "https://new.example.test/index.json",
        cachedLanguagePairs: [],
        loadedLanguagePairs: [],
      }),
    );
  });

  it("preserves in-flight language pair progress during status refreshes", async () => {
    storageMock.state = {
      state: "downloading",
      supportedLanguagePairs: [{ source: "en", target: "de" }],
      cachedLanguagePairs: [],
      loadedLanguagePairs: [],
      activePair: { source: "en", target: "de" },
      registryUrl: "https://example.com/index.json",
      progress: 0.5,
      progressLabel: "Downloaded 2/4 Bergamot model assets.",
      updatedAt: new Date().toISOString(),
    };
    const { getRuntimeState } = await import("../wasm-nmt-runtime");

    await expect(
      getRuntimeState({
        registryUrl: "https://example.com/index.json",
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        state: "downloading",
        activePair: { source: "en", target: "de" },
        progress: 0.5,
        progressLabel: "Downloaded 2/4 Bergamot model assets.",
      }),
    );
  });

  it("does not persist unchanged runtime state during status refreshes", async () => {
    const { getRuntimeState } = await import("../wasm-nmt-runtime");

    await getRuntimeState({
      registryUrl: "https://example.com/index.json",
    });
    storageMock.setStoredWasmNmtRuntimeState.mockClear();

    await getRuntimeState({
      registryUrl: "https://example.com/index.json",
    });

    expect(storageMock.setStoredWasmNmtRuntimeState).not.toHaveBeenCalled();
  });

  it("recovers stale in-flight language pair progress during status refreshes", async () => {
    storageMock.state = {
      state: "downloading",
      supportedLanguagePairs: [{ source: "en", target: "de" }],
      cachedLanguagePairs: [],
      loadedLanguagePairs: [],
      activePair: { source: "en", target: "de" },
      registryUrl: "https://example.com/index.json",
      progress: 0.5,
      progressLabel: "Downloaded 2/4 Bergamot model assets.",
      updatedAt: "1970-01-01T00:00:00.000Z",
    };
    const { getRuntimeState } = await import("../wasm-nmt-runtime");

    const state = await getRuntimeState({
      registryUrl: "https://example.com/index.json",
    });

    expect(state).toEqual(
      expect.objectContaining({
        state: "download-required",
        activePair: { source: "en", target: "de" },
      }),
    );
    expect(state.progress).toBeUndefined();
    expect(state.progressLabel).toBeUndefined();
  });

  it("translates batches through the Bergamot worker and settles worker failures", async () => {
    installWorkerRuntime();
    const { translateBatch } = await import("../wasm-nmt-runtime");

    await expect(
      expectSettles(
        translateBatch(["hello", "world"], {
          sourceLanguage: "en",
          targetLanguage: "de",
        }),
      ),
    ).resolves.toEqual(["translated:hello", "translated:world"]);

    vi.resetModules();
    vi.clearAllMocks();
    storageMock.state = null;
    workerMock.constructorOptions = [];
    workerMock.messages = [];
    installBrowserRuntime();
    installRegistryFetch();
    installFailingWorkerRuntime();
    const { translateBatch: translateFailingBatch } = await import("../wasm-nmt-runtime");

    await expect(
      expectSettles(
        translateFailingBatch(["hello"], {
          sourceLanguage: "en",
          targetLanguage: "de",
        }),
      ),
    ).rejects.toThrow("Worker initialization failed");
  });

  it("rejects worker calls that never return a response", async () => {
    installHangingWorkerRuntime();
    const { translateBatch } = await import("../wasm-nmt-runtime");

    await expect(
      expectSettles(
        translateBatch(
          ["hello"],
          {
            sourceLanguage: "en",
            targetLanguage: "de",
          },
          {
            timeoutMs: 10,
          },
        ),
        50,
      ),
    ).rejects.toThrow("Bergamot worker call initialize timed out");
  });

  it("rejects Bergamot model assets when the registry checksum does not match", async () => {
    installRegistryFetch({ modelHash: "00" });
    vi.stubGlobal("crypto", {
      subtle: {
        digest: vi.fn(async () => new Uint8Array([0xab]).buffer),
      },
    });
    installWorkerRuntime();
    const { preloadLanguagePair } = await import("../wasm-nmt-runtime");

    await expect(
      preloadLanguagePair({
        sourceLanguage: "en",
        targetLanguage: "de",
      }),
    ).rejects.toThrow("checksum");
  });
});
