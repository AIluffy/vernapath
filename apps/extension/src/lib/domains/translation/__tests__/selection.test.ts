import { describe, expect, it } from "vite-plus/test";
import {
  createExclusiveFallbackTranslationSettings,
  normalizeFallbackTranslationSettings,
} from "../selection";

describe("fallback translation selection", () => {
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
});
