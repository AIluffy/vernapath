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
});
