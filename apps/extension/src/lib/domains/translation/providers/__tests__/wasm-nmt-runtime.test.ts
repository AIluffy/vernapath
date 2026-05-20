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

function installRegistryFetch(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) => {
      const href = String(url);
      if (href.endsWith("index.json")) {
        return {
          ok: true,
          json: async () => ({
            ende: {
              model: { name: "https://example.com/ende/model.bin" },
              vocab: { name: "https://example.com/ende/vocab.spm" },
              lex: { name: "https://example.com/ende/lex.bin" },
            },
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

  it("starts the Bergamot worker as a classic worker for importScripts support", async () => {
    installWorkerRuntime();
    const { translateText } = await import("../wasm-nmt-runtime");

    await expect(
      translateText("hello", {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      }),
    ).resolves.toBe("translated:hello");

    expect(workerMock.constructorOptions).toEqual([undefined]);
  });

  it("translates batches through the Bergamot worker and settles worker failures", async () => {
    installWorkerRuntime();
    const { translateBatch } = await import("../wasm-nmt-runtime");

    await expect(
      expectSettles(
        translateBatch(["hello", "world"], {
          sourceLanguage: "en",
          targetLanguage: "zh-CN",
        }),
      ),
    ).resolves.toEqual(["translated:hello", "translated:world"]);

    vi.resetModules();
    vi.clearAllMocks();
    storageMock.state = null;
    workerMock.constructorOptions = [];
    installBrowserRuntime();
    installRegistryFetch();
    installFailingWorkerRuntime();
    const { translateBatch: translateFailingBatch } = await import("../wasm-nmt-runtime");

    await expect(
      expectSettles(
        translateFailingBatch(["hello"], {
          sourceLanguage: "en",
          targetLanguage: "zh-CN",
        }),
      ),
    ).rejects.toThrow("Worker initialization failed");
  });
});
