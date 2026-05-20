import { describe, expect, it } from "vite-plus/test";
import * as launcherHelpers from "../launcher-helpers";
import {
  clampFloatingLauncherPosition,
  createFloatingWasmNmtModelLoad,
  createFloatingWebLlmModelLoad,
  createFloatingProviderSettingsModel,
  getDefaultFloatingLauncherPosition,
  getInitialLanguageStatus,
  createNativeChoiceCountLabel,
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

  it("renders config fields only for the selected floating fallback provider", () => {
    const model = createFloatingProviderSettingsModel({
      fallbackTranslation: {
        mode: "strict-selected-provider",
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

  it("renders LM Studio as a configurable floating fallback provider", () => {
    const model = createFloatingProviderSettingsModel(
      {
        fallbackTranslation: {
          mode: "strict-selected-provider",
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
    expect(model.configFields.map((field) => field.key)).toEqual(["transport", "baseUrl", "model"]);
    expect(model.configFields.map((field) => field.value)).toEqual([
      "http-api",
      "http://localhost:1234/v1",
      "qwen2.5-7b-instruct",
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
          mode: "strict-selected-provider",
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
          mode: "strict-selected-provider",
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
          mode: "strict-selected-provider",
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
          mode: "strict-selected-provider",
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
});
