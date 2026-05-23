import { describe, expect, it } from "vite-plus/test";
import {
  createExclusiveFallbackTranslationSettings,
  createDefaultFallbackTranslationSettings,
  normalizeFallbackTranslationSettings,
} from "../selection";

describe("fallback translation selection", () => {
  it("keeps new public free providers disabled by default while retaining Ollama as the default", () => {
    const defaults = createDefaultFallbackTranslationSettings();

    expect(defaults.selection.selectedProviderId).toBe("ollama");
    expect(defaults.providerConfigs["google-translate-free"]?.enabled).toBe(false);
    expect(defaults.providerConfigs["microsoft-edge-free"]?.enabled).toBe(false);
    expect(defaults.providerConfigs["tartu-nlp"]?.enabled).toBe(false);
  });

  it("keeps only the selected provider enabled for exclusive routing", () => {
    const current = normalizeFallbackTranslationSettings({
      mode: "auto-fallback",
      selection: {
        selectedProviderId: "ollama",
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

    const next = createExclusiveFallbackTranslationSettings(current, "deepl");

    expect(next.mode).toBe("strict-selected-provider");
    expect(next.selection.selectedProviderId).toBe("deepl");
    expect(next.providerConfigs.deepl?.enabled).toBe(true);
    expect(next.providerConfigs.deepl?.apiKeyRef).toBe("deepl-key");
    expect(next.providerConfigs.ollama?.enabled).toBe(false);
    expect(next.providerConfigs.ollama?.model).toBe("llama3.2");
    expect(next.providerConfigs.webllm?.enabled).toBe(false);
  });

  it("can exclusively enable a public free provider without enabling the other fallback providers", () => {
    const current = createDefaultFallbackTranslationSettings();
    const next = createExclusiveFallbackTranslationSettings(current, "google-translate-free");

    expect(next.mode).toBe("strict-selected-provider");
    expect(next.selection.selectedProviderId).toBe("google-translate-free");
    expect(next.providerConfigs["google-translate-free"]?.enabled).toBe(true);
    expect(next.providerConfigs.ollama?.enabled).toBe(false);
    expect(next.providerConfigs["microsoft-edge-free"]?.enabled).toBe(false);
    expect(next.providerConfigs["tartu-nlp"]?.enabled).toBe(false);
  });

  it("normalizes transports against each provider definition", () => {
    const settings = normalizeFallbackTranslationSettings({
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
