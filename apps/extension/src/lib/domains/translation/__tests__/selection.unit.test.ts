import { describe, expect, it } from "vite-plus/test";
import {
  createActiveTranslationProviderSettings,
  createDefaultTranslationProviderSettings,
  normalizeTranslationProviderSettings,
} from "../selection";

describe("translation provider selection", () => {
  it("uses WASM NMT as the default active translation provider", () => {
    const defaults = createDefaultTranslationProviderSettings();

    expect(defaults.selection.activeProviderId).toBe("wasm-nmt");
    expect(defaults.providerConfigs["wasm-nmt"]?.enabled).toBe(true);
    expect(defaults.providerConfigs["google-translate-free"]?.enabled).toBe(false);
    expect(defaults.providerConfigs["microsoft-edge-free"]?.enabled).toBe(false);
    expect(defaults.providerConfigs["tartu-nlp"]?.enabled).toBe(false);
  });

  it("selects the active provider without mutating other provider enablement", () => {
    const current = normalizeTranslationProviderSettings({
      selection: {
        activeProviderId: "ollama",
      },
      providerConfigs: {
        ollama: {
          enabled: true,
          transport: "http-api",
          baseUrl: "http://localhost:11434",
          model: "llama3.2",
        },
        webllm: {
          enabled: true,
          transport: "browser-direct",
          model: "TinyLlama",
        },
        deepl: {
          enabled: true,
          transport: "http-api",
          apiKeyRef: "deepl-key",
        },
      },
    });

    const next = createActiveTranslationProviderSettings(current, "deepl");

    expect(next.selection.activeProviderId).toBe("deepl");
    expect(next.providerConfigs.deepl?.enabled).toBe(true);
    expect(next.providerConfigs.deepl?.apiKeyRef).toBe("deepl-key");
    expect(next.providerConfigs.ollama?.enabled).toBe(true);
    expect(next.providerConfigs.ollama?.model).toBe("llama3.2");
    expect(next.providerConfigs.webllm?.enabled).toBe(true);
  });

  it("preserves explicit provider enabled values during normalization", () => {
    const settings = normalizeTranslationProviderSettings({
      selection: {
        activeProviderId: "ollama",
      },
      providerConfigs: {
        ollama: {
          enabled: true,
        },
        webllm: {
          enabled: true,
        },
        "wasm-nmt": {
          enabled: false,
        },
      },
    });

    expect(settings.selection.activeProviderId).toBe("ollama");
    expect(settings.providerConfigs.ollama?.enabled).toBe(true);
    expect(settings.providerConfigs.webllm?.enabled).toBe(true);
    expect(settings.providerConfigs["wasm-nmt"]?.enabled).toBe(false);
  });

  it("selects a public free provider without changing existing provider enablement", () => {
    const current = createDefaultTranslationProviderSettings();
    const next = createActiveTranslationProviderSettings(current, "google-translate-free");

    expect(next.selection.activeProviderId).toBe("google-translate-free");
    expect(next.providerConfigs["google-translate-free"]?.enabled).toBe(false);
    expect(next.providerConfigs.ollama?.enabled).toBe(false);
    expect(next.providerConfigs["microsoft-edge-free"]?.enabled).toBe(false);
    expect(next.providerConfigs["tartu-nlp"]?.enabled).toBe(false);
  });

  it("normalizes transports against each provider definition", () => {
    const settings = normalizeTranslationProviderSettings({
      providerConfigs: {
        ollama: {
          transport: "browser-direct",
        },
        webllm: {
          transport: "http-api",
        },
        libretranslate: {
          transport: "browser-direct",
        },
      },
    });

    expect(settings.providerConfigs.ollama?.transport).toBe("http-api");
    expect(settings.providerConfigs.webllm?.transport).toBe("browser-direct");
    expect(settings.providerConfigs.libretranslate?.transport).toBe("browser-direct");
  });
});
