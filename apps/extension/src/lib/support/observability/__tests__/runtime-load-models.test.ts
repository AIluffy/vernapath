import { describe, expect, it } from "vite-plus/test";
import {
  createWasmNmtRuntimeLoadModel,
  createWebLlmRuntimeLoadModel,
} from "../runtime-load-models";

describe("runtime load models", () => {
  it("exposes WebLLM loading progress for the selected runtime model", () => {
    const model = createWebLlmRuntimeLoadModel({
      selectedProviderId: "webllm",
      model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      runtimeState: {
        state: "initializing",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        supported: true,
        host: "offscreen",
        transport: "official-engine",
        progress: 0.42,
        progressLabel: "Loading model shards",
        progressElapsedMs: 3250,
        updatedAt: "2026-05-18T00:00:00.000Z",
      },
      cachedModels: [],
      fallbackState: "download-required",
    });

    expect(model).toEqual(
      expect.objectContaining({
        action: null,
        busy: true,
        cached: false,
        elapsedLabel: "3s elapsed",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        progressLabel: "Loading model shards",
        progressPercent: 42,
        ready: false,
        status: "initializing",
      }),
    );
  });

  it("asks WebLLM to load a cached model that is not attached to the current runtime", () => {
    const model = createWebLlmRuntimeLoadModel({
      selectedProviderId: "webllm",
      model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
      runtimeState: {
        state: "ready",
        model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        supported: true,
        host: "offscreen",
        transport: "official-engine",
        warmedUpAt: "2026-05-18T00:00:00.000Z",
        updatedAt: "2026-05-18T00:00:00.000Z",
      },
      cachedModels: ["Llama-3.2-1B-Instruct-q4f16_1-MLC"],
      fallbackState: "download-required",
    });

    expect(model).toEqual(
      expect.objectContaining({
        action: "initialize",
        actionLabel: "Load model",
        busy: false,
        cached: true,
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        ready: false,
        status: "download-required",
      }),
    );
  });

  it("surfaces unsupported Gemini Nano runtime checks instead of marking it ready", () => {
    const model = createWebLlmRuntimeLoadModel({
      selectedProviderId: "webllm",
      model: "gemini-nano",
      runtimeState: {
        state: "unsupported",
        model: "gemini-nano",
        supported: false,
        host: "none",
        transport: "none",
        lastError: "Chrome embedded Gemini Nano is not exposed in this browser context.",
        updatedAt: "2026-05-18T00:00:00.000Z",
      },
      cachedModels: [],
      fallbackState: "download-required",
    });

    expect(model).toEqual(
      expect.objectContaining({
        action: null,
        busy: false,
        cached: true,
        model: "gemini-nano",
        ready: false,
        status: "unsupported",
        statusLabel: "Unsupported",
        detail: "Chrome embedded Gemini Nano is not exposed in this browser context.",
      }),
    );
  });

  it("exposes WASM NMT loading progress for the active language pair", () => {
    const model = createWasmNmtRuntimeLoadModel({
      selectedProviderId: "wasm-nmt",
      runtimeState: {
        state: "downloading",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        cachedLanguagePairs: [],
        activePair: { source: "en", target: "zh-CN" },
        registryUrl: "https://example.com/index.json",
        progress: 0.58,
        progressLabel: "Downloaded 2/4 Bergamot model assets.",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      sourceLanguage: "en",
      targetLanguage: "zh-CN",
    });

    expect(model).toEqual(
      expect.objectContaining({
        action: null,
        busy: true,
        cached: false,
        pairLabel: "en -> zh-CN",
        progressLabel: "Downloaded 2/4 Bergamot model assets.",
        progressPercent: 58,
        ready: false,
        status: "downloading",
      }),
    );
  });

  it("supports caller-specific WASM NMT initialize labels", () => {
    const model = createWasmNmtRuntimeLoadModel({
      selectedProviderId: "wasm-nmt",
      runtimeState: {
        state: "download-required",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        cachedLanguagePairs: [],
        registryUrl: "https://example.com/index.json",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      sourceLanguage: "en",
      targetLanguage: "zh-CN",
      initializeActionLabels: {
        cached: "Load pair",
        missing: "Download pair",
      },
    });

    expect(model).toEqual(
      expect.objectContaining({
        action: "initialize",
        actionLabel: "Download pair",
        pairLabel: "en -> zh-CN",
        status: "download-required",
      }),
    );
  });

  it("does not offer a WASM NMT download when source and target languages match", () => {
    const model = createWasmNmtRuntimeLoadModel({
      selectedProviderId: "wasm-nmt",
      runtimeState: {
        state: "download-required",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        cachedLanguagePairs: [],
        registryUrl: "https://example.com/index.json",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      sourceLanguage: "zh",
      targetLanguage: "zh-CN",
    });

    expect(model).toEqual(
      expect.objectContaining({
        action: null,
        busy: false,
        pairLabel: "zh -> zh-CN",
        ready: true,
        status: "ready",
        statusLabel: "No model needed",
      }),
    );
    expect(model?.detail).toContain("source and target languages already match");
  });

  it("does not offer a WASM NMT download for unsupported explicit language pairs", () => {
    const model = createWasmNmtRuntimeLoadModel({
      selectedProviderId: "wasm-nmt",
      runtimeState: {
        state: "download-required",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        cachedLanguagePairs: [],
        registryUrl: "https://example.com/index.json",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      sourceLanguage: "fr",
      targetLanguage: "zh-CN",
    });

    expect(model).toEqual(
      expect.objectContaining({
        action: null,
        busy: false,
        pairLabel: "fr -> zh-CN",
        ready: false,
        status: "unsupported",
        statusLabel: "Unsupported pair",
      }),
    );
    expect(model?.detail).toContain("WASM NMT does not support fr -> zh-CN");
  });
});
