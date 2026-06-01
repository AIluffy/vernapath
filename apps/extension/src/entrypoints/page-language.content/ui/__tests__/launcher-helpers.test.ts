import { describe, expect, it } from "vite-plus/test";
import * as launcherHelpers from "../launcher-helpers";
import {
  clampFloatingLauncherPosition,
  createFloatingWasmNmtModelLoad,
  createFloatingTranslationProgressModel,
  createFloatingWebLlmModelLoad,
  createFloatingProviderSettingsModel,
  getDefaultFloatingLauncherPosition,
  getInitialLanguageStatus,
  createNativeChoiceCountLabel,
  createFloatingProviderModelLoadPlan,
  shouldAutoLoadFloatingWasmNmtModel,
} from "../launcher-helpers";

describe("launcher helpers", () => {
  it("does not expose debug quick-test grouping helpers", () => {
    expect("getGroupSelectionState" in launcherHelpers).toBe(false);
  });

  it("clamps launcher coordinates inside the viewport margin", () => {
    expect(
      clampFloatingLauncherPosition(
        { x: -20, y: 500 },
        { width: 120, height: 80 },
        { width: 360, height: 640 },
        16,
      ),
    ).toEqual({ x: 16, y: 500 });

    expect(
      clampFloatingLauncherPosition(
        { x: 340, y: 620 },
        { width: 120, height: 80 },
        { width: 360, height: 640 },
        16,
      ),
    ).toEqual({ x: 224, y: 544 });
  });

  it("places the launcher inset from the top-right edge by default", () => {
    expect(
      getDefaultFloatingLauncherPosition(
        { width: 120, height: 80 },
        { width: 360, height: 640 },
        48,
      ),
    ).toEqual({ x: 192, y: 48 });
  });

  it("marks language status failed when no entries are available", () => {
    expect(getInitialLanguageStatus([])).toBe("failed");
    expect(
      getInitialLanguageStatus([
        {
          code: "en",
          label: "English",
          mode: "native",
          available: true,
          active: false,
        },
      ]),
    ).toBe("idle");
  });

  it("counts only native page choices in the launcher metadata summary", () => {
    expect(
      createNativeChoiceCountLabel([
        {
          code: "en",
          label: "English",
          mode: "translation",
          active: true,
          available: true,
        },
        {
          code: "zh-CN",
          label: "Chinese (Simplified)",
          mode: "translation",
          active: false,
          available: true,
        },
      ]),
    ).toBe("0 choices");

    expect(
      createNativeChoiceCountLabel([
        {
          code: "en",
          label: "English",
          mode: "native",
          active: true,
          available: true,
        },
      ]),
    ).toBe("1 choice");
  });

  it("creates a clamped circular progress model for page fallback translation", () => {
    expect(createFloatingTranslationProgressModel(null)).toBeNull();
    expect(
      createFloatingTranslationProgressModel({
        state: "running",
        translatedNodes: 3,
        totalNodes: 8,
        percentage: 37.5,
      }),
    ).toEqual({
      ariaValueText: "3 of 8 blocks processed",
      complete: false,
      label: "3/8",
      percentage: 38,
      statusLabel: "Translating",
      style: "--launcher-translation-progress: 38;",
    });
    expect(
      createFloatingTranslationProgressModel({
        state: "complete",
        translatedNodes: 12,
        totalNodes: 10,
        percentage: 120,
      }),
    ).toEqual({
      ariaValueText: "10 of 10 blocks processed",
      complete: true,
      label: "10/10",
      percentage: 100,
      statusLabel: "Complete",
      style: "--launcher-translation-progress: 100;",
    });
  });

  it("renders config fields only for the selected floating fallback provider", () => {
    const model = createFloatingProviderSettingsModel({
      fallbackTranslation: {
        selection: {
          selectedProviderId: "deepl",
        },
        providerConfigs: {
          deepl: {
            enabled: true,
            transport: "http-api",
            apiKeyRef: "deepl-key",
            baseUrl: "https://deepl.example/v2",
          },
          ollama: {
            enabled: false,
            transport: "http-api",
            baseUrl: "http://localhost:11434",
            model: "llama3.2",
          },
        },
      },
    });

    expect(model.selectedProviderId).toBe("deepl");
    expect(model.providerOptions.map((option) => option.value)).toEqual([
      "ollama",
      "lmstudio",
      "webllm",
      "wasm-nmt",
      "google-translate-free",
      "microsoft-edge-free",
      "tartu-nlp",
      "microsoft-translator",
      "deepl",
      "libretranslate",
    ]);
    expect(model.configFields.map((field) => field.key)).toEqual(["apiKeyRef", "baseUrl"]);
    expect(model.configFields.map((field) => field.value)).toEqual([
      "deepl-key",
      "https://deepl.example/v2",
    ]);
  });

  it("shows public free anylang providers without unnecessary configuration fields", () => {
    const model = createFloatingProviderSettingsModel({
      fallbackTranslation: {
        selection: {
          selectedProviderId: "google-translate-free",
        },
        providerConfigs: {
          "google-translate-free": {
            enabled: true,
            transport: "browser-direct",
          },
        },
      },
    });

    expect(model.selectedProviderId).toBe("google-translate-free");
    expect(model.configFields).toEqual([]);
    expect(model.providerOptions).toContainEqual(
      expect.objectContaining({
        value: "google-translate-free",
        label: "Google Translate Free",
        description: expect.stringContaining("free public endpoint"),
      }),
    );
    expect(model.selectedProviderDescription).toContain("free public endpoint");
  });

  it("loads model discovery only for the selected local fallback provider", () => {
    expect(createFloatingProviderModelLoadPlan("google-translate-free")).toEqual({
      loadOllamaModels: false,
      loadLmStudioModels: false,
      clearOllamaModels: true,
      clearLmStudioModels: true,
    });
    expect(createFloatingProviderModelLoadPlan("webllm")).toEqual({
      loadOllamaModels: false,
      loadLmStudioModels: false,
      clearOllamaModels: true,
      clearLmStudioModels: true,
    });
    expect(createFloatingProviderModelLoadPlan("ollama")).toEqual({
      loadOllamaModels: true,
      loadLmStudioModels: false,
      clearOllamaModels: false,
      clearLmStudioModels: true,
    });
    expect(createFloatingProviderModelLoadPlan("lmstudio")).toEqual({
      loadOllamaModels: false,
      loadLmStudioModels: true,
      clearOllamaModels: true,
      clearLmStudioModels: false,
    });
  });

  it("warns when the selected TartuNLP provider cannot handle the current language pair", () => {
    const model = createFloatingProviderSettingsModel(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "tartu-nlp",
          },
          providerConfigs: {
            "tartu-nlp": {
              enabled: true,
              transport: "browser-direct",
            },
          },
        },
      },
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
    );

    expect(model.selectedProviderId).toBe("tartu-nlp");
    expect(model.selectedProviderCompatibility).toEqual({
      compatible: false,
      detail:
        "TartuNLP cannot translate en -> zh-CN. It supports only en, et, de, lt, lv, fi, ru, no, hu, se and requires a detected source language.",
    });
  });

  it("marks the selected TartuNLP provider compatible for supported explicit pairs", () => {
    const model = createFloatingProviderSettingsModel(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "tartu-nlp",
          },
          providerConfigs: {
            "tartu-nlp": {
              enabled: true,
              transport: "browser-direct",
            },
          },
        },
      },
      {
        sourceLanguage: "en-US",
        targetLanguage: "et",
      },
    );

    expect(model.selectedProviderCompatibility).toEqual({
      compatible: true,
      detail: "TartuNLP can translate en-US -> et.",
    });
  });

  it("renders LM Studio as a configurable floating fallback provider", () => {
    const model = createFloatingProviderSettingsModel(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "lmstudio",
          },
          providerConfigs: {
            lmstudio: {
              enabled: true,
              transport: "http-api",
              baseUrl: "http://localhost:1234/v1",
              model: "qwen2.5-7b-instruct",
            },
          },
        },
      },
      {
        lmstudioModelOptions: ["qwen2.5-7b-instruct", "deepseek-r1-distill-qwen-7b"],
      },
    );

    expect(model.selectedProviderId).toBe("lmstudio");
    expect(model.providerOptions).toContainEqual(
      expect.objectContaining({
        value: "lmstudio",
        label: "LM Studio",
      }),
    );
    expect(model.configFields.map((field) => field.key)).toEqual([
      "transport",
      "baseUrl",
      "model",
      "loadPolicy",
    ]);
    expect(model.configFields.map((field) => field.value)).toEqual([
      "http-api",
      "http://localhost:1234/v1",
      "qwen2.5-7b-instruct",
      "on-select",
    ]);
    expect(model.configFields.find((field) => field.key === "model")?.suggestions).toEqual([
      "qwen2.5-7b-instruct",
      "deepseek-r1-distill-qwen-7b",
    ]);
    expect(model.configFields.find((field) => field.key === "model")).toEqual(
      expect.objectContaining({
        control: "select",
        selectOptions: [
          {
            value: "qwen2.5-7b-instruct",
            label: "qwen2.5-7b-instruct",
          },
          {
            value: "deepseek-r1-distill-qwen-7b",
            label: "deepseek-r1-distill-qwen-7b",
          },
        ],
      }),
    );
    expect(model.configFields.find((field) => field.key === "baseUrl")?.control).toBe("input");
  });

  it("exposes WebLLM loading progress for the selected floating fallback model", () => {
    const model = createFloatingWebLlmModelLoad(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "webllm",
          },
          providerConfigs: {
            webllm: {
              enabled: true,
              transport: "browser-direct",
              model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
              loadPolicy: "manual",
            },
          },
        },
      },
      {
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
      [],
    );

    expect(model).toEqual(
      expect.objectContaining({
        action: null,
        busy: true,
        cached: false,
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        progressLabel: "Loading model shards",
        progressPercent: 42,
        ready: false,
        status: "initializing",
      }),
    );
  });

  it("asks the floating panel to load WebLLM when the selected model is cached but not attached", () => {
    const model = createFloatingWebLlmModelLoad(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "webllm",
          },
          providerConfigs: {
            webllm: {
              enabled: true,
              transport: "browser-direct",
              model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
              loadPolicy: "manual",
            },
          },
        },
      },
      {
        state: "ready",
        model: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        supported: true,
        host: "offscreen",
        transport: "official-engine",
        warmedUpAt: "2026-05-18T00:00:00.000Z",
        updatedAt: "2026-05-18T00:00:00.000Z",
      },
      ["Llama-3.2-1B-Instruct-q4f16_1-MLC"],
    );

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

  it("exposes WASM NMT loading progress for the selected floating fallback pair", () => {
    const model = createFloatingWasmNmtModelLoad(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "wasm-nmt",
          },
          providerConfigs: {
            "wasm-nmt": {
              enabled: true,
              transport: "local-runtime",
              loadPolicy: "on-select",
            },
          },
        },
      },
      {
        state: "downloading",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        cachedLanguagePairs: [],
        activePair: { source: "en", target: "zh-CN" },
        registryUrl: "https://example.com/index.json",
        progress: 0.5,
        progressLabel: "Downloaded 2/4 Bergamot model assets.",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
    );

    expect(model).toEqual(
      expect.objectContaining({
        action: null,
        busy: true,
        cached: false,
        pairLabel: "en -> zh-CN",
        progressLabel: "Downloaded 2/4 Bergamot model assets.",
        progressPercent: 50,
        ready: false,
        status: "downloading",
      }),
    );
  });

  it("asks the floating panel to load WASM NMT when the selected pair is not cached", () => {
    const model = createFloatingWasmNmtModelLoad(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "wasm-nmt",
          },
          providerConfigs: {
            "wasm-nmt": {
              enabled: true,
              transport: "local-runtime",
              loadPolicy: "on-select",
            },
          },
        },
      },
      {
        state: "download-required",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        cachedLanguagePairs: [],
        registryUrl: "https://example.com/index.json",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
    );

    expect(model).toEqual(
      expect.objectContaining({
        action: "initialize",
        actionLabel: "Download pair",
        busy: false,
        cached: false,
        pairLabel: "en -> zh-CN",
        ready: false,
        status: "download-required",
      }),
    );
  });

  it("asks the floating panel to attach cached WASM NMT assets when the worker has not loaded them", () => {
    const model = createFloatingWasmNmtModelLoad(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "wasm-nmt",
          },
          providerConfigs: {
            "wasm-nmt": {
              enabled: true,
              transport: "local-runtime",
              loadPolicy: "on-select",
            },
          },
        },
      },
      {
        state: "download-required",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        cachedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        loadedLanguagePairs: [],
        registryUrl: "https://example.com/index.json",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
    );

    expect(model).toEqual(
      expect.objectContaining({
        action: "initialize",
        actionLabel: "Load pair",
        busy: false,
        cached: true,
        pairLabel: "en -> zh-CN",
        ready: false,
        status: "download-required",
      }),
    );
  });

  it("marks the floating WASM NMT pair ready only after the worker has loaded it", () => {
    const model = createFloatingWasmNmtModelLoad(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "wasm-nmt",
          },
          providerConfigs: {
            "wasm-nmt": {
              enabled: true,
              transport: "local-runtime",
              loadPolicy: "on-select",
            },
          },
        },
      },
      {
        state: "ready",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        cachedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        loadedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        activePair: { source: "en", target: "zh-CN" },
        registryUrl: "https://example.com/index.json",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
    );

    expect(model).toEqual(
      expect.objectContaining({
        action: null,
        busy: false,
        cached: true,
        pairLabel: "en -> zh-CN",
        ready: true,
        status: "ready",
      }),
    );
  });

  it("shows WASM NMT errors only for the requested pair that failed", () => {
    const model = createFloatingWasmNmtModelLoad(
      {
        fallbackTranslation: {
          selection: {
            selectedProviderId: "wasm-nmt",
          },
          providerConfigs: {
            "wasm-nmt": {
              enabled: true,
              transport: "local-runtime",
              loadPolicy: "on-select",
            },
          },
        },
      },
      {
        state: "ready",
        supportedLanguagePairs: [
          { source: "en", target: "de" },
          { source: "en", target: "zh-CN" },
        ],
        cachedLanguagePairs: [{ source: "en", target: "de" }],
        loadedLanguagePairs: [{ source: "en", target: "de" }],
        pairErrors: {
          "en->zh-CN": "Checksum failed for en -> zh-CN.",
        },
        activePair: { source: "en", target: "de" },
        registryUrl: "https://example.com/index.json",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
    );

    expect(model).toEqual(
      expect.objectContaining({
        action: "retry",
        cached: false,
        detail: "Checksum failed for en -> zh-CN.",
        pairLabel: "en -> zh-CN",
        ready: false,
        status: "error",
      }),
    );
  });

  it("auto-loads WASM NMT only for on-select pairs that still need initialization", () => {
    const settings = {
      fallbackTranslation: {
        selection: {
          selectedProviderId: "wasm-nmt",
        },
        providerConfigs: {
          "wasm-nmt": {
            enabled: true,
            transport: "local-runtime",
            loadPolicy: "on-select",
          },
        },
      },
    } as const;
    const modelLoad = createFloatingWasmNmtModelLoad(
      settings,
      {
        state: "download-required",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
        cachedLanguagePairs: [],
        registryUrl: "https://example.com/index.json",
        updatedAt: "2026-05-20T00:00:00.000Z",
      },
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
    );

    expect(shouldAutoLoadFloatingWasmNmtModel(settings, modelLoad)).toBe(true);
    expect(
      shouldAutoLoadFloatingWasmNmtModel(
        {
          fallbackTranslation: {
            ...settings.fallbackTranslation,
            providerConfigs: {
              "wasm-nmt": {
                enabled: true,
                transport: "local-runtime",
                loadPolicy: "manual",
              },
            },
          },
        } as const,
        modelLoad,
      ),
    ).toBe(false);
    expect(
      shouldAutoLoadFloatingWasmNmtModel(settings, {
        ...modelLoad!,
        action: null,
        ready: true,
      }),
    ).toBe(false);
  });
});
