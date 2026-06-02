import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

interface TranslatorMockInstance {
  translate: ReturnType<typeof vi.fn>;
  translateBatch: ReturnType<typeof vi.fn>;
}

const translatorMocks = vi.hoisted(() => {
  const instances: Record<string, TranslatorMockInstance[]> = {};
  const failedTextsByTranslator: Record<string, string[]> = {};

  function createTranslatorClass(name: string, languages: string[], autoSource: boolean) {
    instances[name] = [];

    return class {
      static readonly translatorName = name;
      static isSupportedAutoFrom() {
        return autoSource;
      }
      static getSupportedLanguages() {
        return languages;
      }

      translate = vi.fn(async (text: string, from: string, to: string) => {
        if (failedTextsByTranslator[name]?.includes(text)) {
          throw new SyntaxError("Unexpected token '<', \"<!DOCTYPE\" is not valid JSON");
        }

        return `${name}:${from}->${to}:${text}`;
      });

      translateBatch = vi.fn(async (texts: string[], from: string, to: string) => {
        return texts.map((text) => `${name}:${from}->${to}:${text}`);
      });

      checkLimitExceeding() {
        return 0;
      }

      getLengthLimit() {
        return 5000;
      }

      getRequestsTimeout() {
        return 0;
      }

      constructor() {
        instances[name]?.push(this);
      }
    };
  }

  return {
    failedTextsByTranslator,
    instances,
    GoogleTranslatorTokenFree: createTranslatorClass("google-token-free", ["en", "fr", "zh"], true),
    MicrosoftTranslator: createTranslatorClass(
      "microsoft-edge-free",
      ["en", "fr", "zh-Hans"],
      true,
    ),
    TartuNLPTranslator: createTranslatorClass("tartu-nlp", ["en", "et", "de"], false),
  };
});

vi.mock("anylang/esm/translators/GoogleTranslator", () => ({
  GoogleTranslatorTokenFree: translatorMocks.GoogleTranslatorTokenFree,
}));

vi.mock("anylang/esm/translators/MicrosoftTranslator", () => ({
  MicrosoftTranslator: translatorMocks.MicrosoftTranslator,
}));

vi.mock("anylang/esm/translators/TartuNLPTranslator", () => ({
  TartuNLPTranslator: translatorMocks.TartuNLPTranslator,
}));

vi.mock("../fetcher", () => ({
  createAnylangFetcher: vi.fn(() => async () => {
    return {
      data: {},
      headers: new Map(),
      ok: true,
      status: 200,
      statusText: "OK",
    };
  }),
}));

import {
  FREE_ANYLANG_TRANSLATION_PROVIDERS,
  googleTranslateFreeTranslationProvider,
  microsoftEdgeFreeTranslationProvider,
  tartuNlpTranslationProvider,
} from "../free";

describe("free anylang translation providers", () => {
  beforeEach(() => {
    for (const providerInstances of Object.values(translatorMocks.instances)) {
      providerInstances.length = 0;
    }
    for (const translatorName of Object.keys(translatorMocks.failedTextsByTranslator)) {
      delete translatorMocks.failedTextsByTranslator[translatorName];
    }
  });

  it("registers no-key public free translator providers as disabled-by-default browser-direct providers", () => {
    expect(FREE_ANYLANG_TRANSLATION_PROVIDERS.map((provider) => provider.id)).toEqual([
      "google-translate-free",
      "microsoft-edge-free",
      "tartu-nlp",
    ]);

    for (const provider of FREE_ANYLANG_TRANSLATION_PROVIDERS) {
      expect(provider.meta.transport).toBe("browser-direct");
      expect(provider.meta.capabilities).toMatchObject({
        defaultEnabled: false,
        experimental: true,
        freeService: true,
        publicEndpoint: true,
        requiresExplicitEnablement: true,
      });
    }
  });

  it("reports ready status only when enabled and disabled status when current policy disables it", async () => {
    await expect(
      googleTranslateFreeTranslationProvider.getStatus({ enabled: true }),
    ).resolves.toMatchObject({
      state: "ready",
      available: true,
      detail: expect.stringContaining("Google Translate free public endpoint"),
    });

    await expect(
      googleTranslateFreeTranslationProvider.getStatus({ enabled: false }),
    ).resolves.toMatchObject({
      state: "disabled",
      available: false,
    });
  });

  it("uses translator language metadata for pair support and blocks TartuNLP auto-source routing", async () => {
    await expect(
      googleTranslateFreeTranslationProvider.supportsPair?.("auto", "zh-CN", {}),
    ).resolves.toMatchObject({
      supported: true,
    });

    await expect(
      tartuNlpTranslationProvider.supportsPair?.("auto", "en", {}),
    ).resolves.toMatchObject({
      supported: false,
      reason: expect.stringContaining("requires an explicit source language"),
    });

    await expect(
      tartuNlpTranslationProvider.supportsPair?.("et", "zh-CN", {}),
    ).resolves.toMatchObject({
      supported: false,
      reason: expect.stringContaining("supports only en, et, de, lt, lv, fi, ru, no, hu, se"),
    });
  });

  it("translates single text and batches through the underlying anylang translators", async () => {
    await expect(
      microsoftEdgeFreeTranslationProvider.translate?.({
        sourceLanguage: "en",
        targetLanguage: "fr",
        text: "hello",
      }),
    ).resolves.toBe("microsoft-edge-free:en->fr:hello");

    await expect(
      googleTranslateFreeTranslationProvider.translateBatch?.({
        sourceLanguage: "en",
        targetLanguage: "fr",
        texts: ["one", "two"],
      }),
    ).resolves.toEqual(["google-token-free:en->fr:one", "google-token-free:en->fr:two"]);

    expect(translatorMocks.instances["microsoft-edge-free"]?.[0]?.translate).toHaveBeenCalledWith(
      "hello",
      "en",
      "fr",
    );
    expect(translatorMocks.instances["google-token-free"]?.[0]?.translate).toHaveBeenCalledTimes(2);
    expect(translatorMocks.instances["google-token-free"]?.[0]?.translate).toHaveBeenNthCalledWith(
      1,
      "one",
      "en",
      "fr",
    );
    expect(translatorMocks.instances["google-token-free"]?.[0]?.translate).toHaveBeenNthCalledWith(
      2,
      "two",
      "en",
      "fr",
    );
    expect(
      translatorMocks.instances["google-token-free"]?.[0]?.translateBatch,
    ).not.toHaveBeenCalled();
  });

  it("stops Google free batch translation after the first public endpoint failure", async () => {
    translatorMocks.failedTextsByTranslator["google-token-free"] = ["two"];

    await expect(
      googleTranslateFreeTranslationProvider.translateBatch?.({
        sourceLanguage: "en",
        targetLanguage: "fr",
        texts: ["one", "two", "three"],
      }),
    ).rejects.toThrow(
      "Google Translate Free stopped because the public endpoint failed or returned a block page.",
    );

    expect(translatorMocks.instances["google-token-free"]?.[0]?.translate).toHaveBeenCalledTimes(2);
    expect(translatorMocks.instances["google-token-free"]?.[0]?.translate).toHaveBeenNthCalledWith(
      1,
      "one",
      "en",
      "fr",
    );
    expect(translatorMocks.instances["google-token-free"]?.[0]?.translate).toHaveBeenNthCalledWith(
      2,
      "two",
      "en",
      "fr",
    );
    expect(
      translatorMocks.instances["google-token-free"]?.[0]?.translateBatch,
    ).not.toHaveBeenCalled();
  });

  it("normalizes loose locale matches before invoking the anylang translator", async () => {
    await expect(
      microsoftEdgeFreeTranslationProvider.translate?.({
        sourceLanguage: "zh-CN",
        targetLanguage: "en",
        text: "你好",
      }),
    ).resolves.toBe("microsoft-edge-free:zh-Hans->en:你好");

    expect(translatorMocks.instances["microsoft-edge-free"]?.[0]?.translate).toHaveBeenCalledWith(
      "你好",
      "zh-Hans",
      "en",
    );

    await expect(
      microsoftEdgeFreeTranslationProvider.translateBatch?.({
        sourceLanguage: "zh-CN",
        targetLanguage: "fr",
        texts: ["一", "二"],
      }),
    ).resolves.toEqual([
      "microsoft-edge-free:zh-Hans->fr:一",
      "microsoft-edge-free:zh-Hans->fr:二",
    ]);

    expect(
      translatorMocks.instances["microsoft-edge-free"]?.[1]?.translateBatch,
    ).toHaveBeenCalledWith(["一", "二"], "zh-Hans", "fr");
  });
});
