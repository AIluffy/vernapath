import { describe, expect, it } from "vite-plus/test";

import {
  getTranslationProviderConfigFieldValue,
  isTranslationProviderConfigFieldKey,
} from "../provider-config-fields";
import type { TranslationProviderUserConfig } from "../selection";

describe("provider config fields", () => {
  it("reads stored provider config values through one shared field-key helper", () => {
    const config: TranslationProviderUserConfig = {
      enabled: true,
      transport: "http-api",
      baseUrl: "https://api.example.com",
      model: "gpt-4.1-mini",
      prompt: "Translate only",
      contextWindow: 8192,
      loadPolicy: "on-select",
      registryUrl: "https://registry.example.com/index.json",
      apiKeyRef: "secret-ref",
      region: "eastus",
    };

    expect(getTranslationProviderConfigFieldValue(config, "enabled")).toBe(true);
    expect(getTranslationProviderConfigFieldValue(config, "transport")).toBe("http-api");
    expect(getTranslationProviderConfigFieldValue(config, "baseUrl")).toBe(
      "https://api.example.com",
    );
    expect(getTranslationProviderConfigFieldValue(config, "model")).toBe("gpt-4.1-mini");
    expect(getTranslationProviderConfigFieldValue(config, "prompt")).toBe("Translate only");
    expect(getTranslationProviderConfigFieldValue(config, "contextWindow")).toBe(8192);
    expect(getTranslationProviderConfigFieldValue(config, "loadPolicy")).toBe("on-select");
    expect(getTranslationProviderConfigFieldValue(config, "registryUrl")).toBe(
      "https://registry.example.com/index.json",
    );
    expect(getTranslationProviderConfigFieldValue(config, "apiKeyRef")).toBe("secret-ref");
    expect(getTranslationProviderConfigFieldValue(config, "region")).toBe("eastus");
  });

  it("treats component-only contextWindowEnabled as a known action field", () => {
    expect(isTranslationProviderConfigFieldKey("contextWindowEnabled")).toBe(true);
    expect(getTranslationProviderConfigFieldValue({}, "contextWindowEnabled")).toBe(false);
    expect(isTranslationProviderConfigFieldKey("unknown")).toBe(false);
  });
});
