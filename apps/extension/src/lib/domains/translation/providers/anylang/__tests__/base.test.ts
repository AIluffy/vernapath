import { describe, expect, it } from "vite-plus/test";
import type { TranslatorInstanceMembers } from "anylang/esm/translators/Translator";
import {
  createAnylangTranslationProvider,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_REGION,
} from "../base";

describe("createAnylangTranslationProvider", () => {
  it("reports translation API providers as unavailable until required credential fields are configured", async () => {
    const provider = createAnylangTranslationProvider({
      id: "test-api",
      label: "Test API",
      description: "Test translation API provider.",
      transport: "http-api",
      capabilities: {
        [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY]: true,
        [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_REGION]: true,
      },
      createTranslator() {
        return {
          translate: async (text: string) => text,
          translateBatch: async (texts: string[]) => texts,
        } as unknown as TranslatorInstanceMembers;
      },
    });

    await expect(provider.getStatus({ enabled: true })).resolves.toMatchObject({
      state: "unavailable",
      available: false,
      detail: "Test API requires a configured apiKeyRef before it can execute.",
    });

    await expect(
      provider.getStatus({
        enabled: true,
        apiKeyRef: "api-key",
      }),
    ).resolves.toMatchObject({
      state: "unavailable",
      available: false,
      detail: "Test API requires a configured region before it can execute.",
    });

    await expect(
      provider.getStatus({
        enabled: true,
        apiKeyRef: "api-key",
        region: "eastus",
      }),
    ).resolves.toMatchObject({
      state: "ready",
      available: true,
    });
  });
});
