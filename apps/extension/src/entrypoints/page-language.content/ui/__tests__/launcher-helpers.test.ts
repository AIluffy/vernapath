import { describe, expect, it } from "vite-plus/test";
import * as launcherHelpers from "../launcher-helpers";
import {
  createFloatingWasmNmtModelLoad,
  shouldAutoLoadFloatingWasmNmtModel,
} from "../launcher-helpers";

describe("launcher helpers", () => {
  it("does not expose removed debug launcher helpers", () => {
    expect("getGroupSelectionState" in launcherHelpers).toBe(false);
    expect("createFloatingProviderSettingsModel" in launcherHelpers).toBe(false);
    expect("createFloatingTranslationProgressModel" in launcherHelpers).toBe(false);
    expect("clampFloatingLauncherPosition" in launcherHelpers).toBe(false);
  });

  it("exposes WASM NMT loading progress for the selected fallback pair", () => {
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

  it("asks to load WASM NMT when the selected pair is not cached", () => {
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

  it("asks to attach cached WASM NMT assets when the worker has not loaded them", () => {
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

  it("marks the WASM NMT pair ready only after the worker has loaded it", () => {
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
