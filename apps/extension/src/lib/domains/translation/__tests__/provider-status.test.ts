import { describe, expect, it } from "vite-plus/test";
import { normalizeFallbackTranslationSettings } from "~/lib/domains/translation/selection";
import type { ExtensionSettings } from "~/lib/platform/storage/settings";
import { buildProviderScopedTranslationProviderContext } from "../provider-status";

describe("buildProviderScopedTranslationProviderContext", () => {
  it("passes translation API credential fields from provider config into provider context", () => {
    const settings = {
      fallbackTranslation: normalizeFallbackTranslationSettings({
        providerConfigs: {
          "microsoft-translator": {
            enabled: true,
            transport: "http-api",
            apiKeyRef: "azure-key",
            region: "eastus",
          },
        },
      }),
      startupMode: "auto",
    } as ExtensionSettings;

    const context = buildProviderScopedTranslationProviderContext(settings, "microsoft-translator");

    expect(context.apiKeyRef).toBe("azure-key");
    expect(context.region).toBe("eastus");
  });

  it("keeps browser-runtime translation allowed when startup mode is lite", () => {
    const settings = {
      fallbackTranslation: normalizeFallbackTranslationSettings({
        providerConfigs: {
          webllm: {
            enabled: true,
            transport: "browser-direct",
            model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
          },
        },
      }),
      startupMode: "lite",
    } as ExtensionSettings;

    const context = buildProviderScopedTranslationProviderContext(settings, "webllm");

    expect(context.currentMode).toBe("lite");
    expect(context.allowBrowserRuntimeTranslation).toBe(true);
  });
});
