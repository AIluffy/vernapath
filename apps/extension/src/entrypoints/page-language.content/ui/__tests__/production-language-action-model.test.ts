import { describe, expect, it } from "vite-plus/test";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import type { FallbackTranslationSettings } from "~/lib/domains/translation/selection";
import {
  createProductionLanguageActionModel,
  createProductionLanguageToastModel,
} from "../production-language-action-model";

const targetLanguage = "zh-CN";

function createCapability(
  supportedLanguages: SiteLanguageCapability["supportedLanguages"] = [],
): SiteLanguageCapability {
  return {
    pageLang: "en",
    supportedLanguages,
    confidence: 0.82,
    switchMode: supportedLanguages.length ? "dom-click" : "unknown",
  };
}

function createEntries(mode: ResolvedLanguageEntry["mode"]): ResolvedLanguageEntry[] {
  return [
    {
      code: "en",
      label: "English",
      mode: "native",
      active: true,
      available: true,
    },
    {
      code: targetLanguage,
      label: "Chinese (Simplified)",
      mode,
      active: false,
      available: true,
    },
  ];
}

function createFallbackTranslation(
  override: Partial<FallbackTranslationSettings> = {},
): FallbackTranslationSettings {
  return {
    selection: {
      selectedProviderId: "wasm-nmt",
      ...override.selection,
    },
    providerConfigs: {
      "wasm-nmt": {
        enabled: true,
        transport: "local-runtime",
        loadPolicy: "on-select",
        registryUrl: "https://example.com/index.json",
      },
      ...override.providerConfigs,
    },
  };
}

describe("production language action model", () => {
  it("recommends the site language switcher when the target language is natively available", () => {
    const model = createProductionLanguageActionModel({
      capability: createCapability([
        {
          code: targetLanguage,
          label: "Chinese",
          source: "site",
          available: true,
        },
      ]),
      entries: createEntries("native"),
      fallbackTranslation: createFallbackTranslation(),
      operationStatus: "idle",
      targetLanguage,
    });

    expect(model).toEqual(
      expect.objectContaining({
        badgeLabel: "Site",
        canRunPrimaryAction: true,
        description: "This site supports Chinese. We'll use its own language switcher.",
        primaryLabel: "Read in Chinese",
        state: "native-switch-ready",
        targetLanguageLabel: "Chinese",
        title: "Read this page in Chinese",
      }),
    );
  });

  it("recommends local translation when no native target language is found", () => {
    const model = createProductionLanguageActionModel({
      capability: createCapability(),
      entries: createEntries("translation"),
      fallbackTranslation: createFallbackTranslation(),
      operationStatus: "idle",
      targetLanguage,
    });

    expect(model).toEqual(
      expect.objectContaining({
        badgeLabel: "Local",
        canRunPrimaryAction: true,
        description: "No Chinese version was found. We'll use private local translation.",
        primaryLabel: "Read in Chinese",
        state: "local-translation-ready",
        targetLanguageLabel: "Chinese",
        title: "Read this page in Chinese",
      }),
    );
  });

  it("uses neutral copy when the configured fallback provider is remote", () => {
    const model = createProductionLanguageActionModel({
      capability: createCapability(),
      entries: createEntries("translation"),
      fallbackTranslation: createFallbackTranslation({
        selection: {
          selectedProviderId: "google-translate-free",
        },
        providerConfigs: {
          "google-translate-free": {
            enabled: true,
            transport: "browser-direct",
          },
        },
      }),
      operationStatus: "idle",
      targetLanguage,
    });

    expect(model).toEqual(
      expect.objectContaining({
        badgeLabel: "Translate",
        canRunPrimaryAction: true,
        description:
          "No Chinese version was found. We'll translate this page using your saved setup.",
        primaryLabel: "Read in Chinese",
        state: "local-translation-ready",
        targetLanguageLabel: "Chinese",
        title: "Read this page in Chinese",
      }),
    );
  });

  it("requires setup before fallback translation when the selected provider is incomplete", () => {
    const model = createProductionLanguageActionModel({
      capability: createCapability(),
      entries: createEntries("translation"),
      fallbackTranslation: createFallbackTranslation({
        selection: {
          selectedProviderId: "deepl",
        },
        providerConfigs: {
          deepl: {
            enabled: true,
            transport: "http-api",
            baseUrl: "",
            apiKeyRef: "",
          },
        },
      }),
      operationStatus: "idle",
      targetLanguage,
    });

    expect(model).toEqual(
      expect.objectContaining({
        badgeLabel: "Setup",
        canRunPrimaryAction: true,
        description: "Choose a translation engine before translating pages.",
        primaryLabel: "Set up once",
        state: "setup-required",
        title: "Set up translation",
      }),
    );
  });

  it("maps running fallback progress into a production translation state", () => {
    const model = createProductionLanguageActionModel({
      capability: createCapability(),
      entries: createEntries("translation"),
      fallbackTranslation: createFallbackTranslation(),
      operationStatus: "fallback",
      operationInFlight: true,
      targetLanguage,
      translationProgress: {
        state: "running",
        translatedNodes: 5,
        totalNodes: 12,
        percentage: 42,
      },
    });

    expect(model).toEqual(
      expect.objectContaining({
        badgeLabel: "Local",
        canRunPrimaryAction: false,
        primaryLabel: "Translating...",
        progressPercent: 42,
        state: "translating",
        title: "Translating this page to Chinese",
      }),
    );
    expect(createProductionLanguageToastModel(model)).toEqual({
      kind: "progress",
      message: "Translating locally 42%",
      progressPercent: 42,
    });
  });

  it("keeps completed fallback translation labeled as local", () => {
    const model = createProductionLanguageActionModel({
      capability: createCapability(),
      entries: createEntries("translation"),
      fallbackTranslation: createFallbackTranslation(),
      operationStatus: "fallback",
      operationInFlight: false,
      targetLanguage,
    });

    expect(model).toEqual(
      expect.objectContaining({
        badgeLabel: "Local",
        state: "success",
        title: "Page translated to Chinese",
      }),
    );
    expect(createProductionLanguageToastModel(model)).toEqual({
      kind: "success",
      message: "Page translated to Chinese",
    });
  });

  it("summarizes failed switches with recovery copy", () => {
    const model = createProductionLanguageActionModel({
      capability: createCapability([
        {
          code: targetLanguage,
          label: "Chinese",
          source: "site",
          available: true,
        },
      ]),
      entries: createEntries("native"),
      fallbackTranslation: createFallbackTranslation(),
      operationStatus: "failed",
      statusDetail: "The site menu changed before we could click it.",
      targetLanguage,
    });

    expect(model).toEqual(
      expect.objectContaining({
        badgeLabel: "Error",
        canRunPrimaryAction: true,
        description: "The site menu changed before we could click it.",
        primaryLabel: "Try again",
        secondaryLabel: "Open settings",
        state: "failed",
        title: "Couldn't switch to Chinese",
      }),
    );
    expect(createProductionLanguageToastModel(model)).toEqual({
      kind: "error",
      message: "The site menu changed before we could click it.",
    });
  });
});
