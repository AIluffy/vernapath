import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const orchestratorState = vi.hoisted(() => ({
  capability: null as unknown,
  probes: [] as unknown[],
  cachedRecipe: null as unknown,
  snapshots: [] as unknown[],
  verification: null as unknown,
  attempts: [] as unknown[],
  invalidatedUrls: [] as string[],
  promotedUrls: [] as string[],
  selectedProviders: [] as string[],
  metrics: [] as Array<{ name: string; amount?: number }>,
  sleptMs: [] as number[],
}));

vi.mock("~/lib/domains/language/resolver", () => ({
  resolveSiteLanguageCapability: async () => orchestratorState.capability,
}));

vi.mock("~/lib/domains/language/probe-collection", () => ({
  collectDetectionProbes: () => orchestratorState.probes,
}));

vi.mock("~/lib/domains/language/recipe-cache", () => ({
  getCachedRecipe: () => orchestratorState.cachedRecipe,
  invalidateRecipe: async (url: string) => {
    orchestratorState.invalidatedUrls.push(url);
  },
  promoteRecipeToVerified: async (url: string) => {
    orchestratorState.promotedUrls.push(url);
  },
}));

vi.mock("~/lib/domains/language/switching/switch-verify", () => ({
  captureLanguageSnapshot: () =>
    orchestratorState.snapshots.shift() ?? {
      url: "https://example.test/en/page",
      documentLang: "en",
      sampledLanguage: "en",
    },
  verifyLanguageSwitch: () => orchestratorState.verification,
}));

vi.mock("~/lib/domains/language/switch-attempts", () => ({
  buildNativeSwitchAttempts: () => orchestratorState.attempts,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    info: () => undefined,
    debug: () => undefined,
  }),
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  incrementMetric: (name: string, amount?: number) => {
    orchestratorState.metrics.push({ name, amount });
  },
  recordDuration: () => undefined,
  recordProviderSelection: (providerId: string) => {
    orchestratorState.selectedProviders.push(providerId);
  },
}));

vi.mock("~/lib/platform/storage/settings", async () => {
  const actual = await vi.importActual<typeof import("~/lib/platform/storage/settings")>(
    "~/lib/platform/storage/settings",
  );
  return {
    ...actual,
    isRecipeSiteDisabled: () => false,
  };
});

vi.mock("~/utils", () => ({
  sleep: async (durationMs: number) => {
    orchestratorState.sleptMs.push(durationMs);
  },
  uniqueBy: <T, TValue>(items: T[], getValue: (item: T) => TValue) => {
    const seen = new Set<TValue>();
    return items.filter((item) => {
      const value = getValue(item);
      if (seen.has(value)) {
        return false;
      }

      seen.add(value);
      return true;
    });
  },
}));

vi.mock("~/lib/domains/language/normalization/locale-matcher", () => ({
  areLocalesEquivalent: (left?: string, right?: string) =>
    (left ?? "").toLowerCase() === (right ?? "").toLowerCase(),
  getLocaleLabel: (locale: string) => locale,
  matchLocaleLoose: (target: string, candidates: string[]) =>
    candidates.find((candidate) => candidate.toLowerCase() === target.toLowerCase()),
}));

describe("switchPageLanguage", () => {
  beforeEach(() => {
    orchestratorState.capability = {
      pageLang: "en",
      supportedLanguages: [
        { code: "en", label: "English", source: "site", available: true, active: true },
        { code: "fr", label: "French", source: "site", available: true },
      ],
      switchMode: "dom-click",
      confidence: 0.9,
    };
    orchestratorState.probes = [];
    orchestratorState.cachedRecipe = null;
    orchestratorState.snapshots = [
      {
        url: "https://example.test/en/page",
        documentLang: "en",
        sampledLanguage: "en",
      },
      {
        url: "https://example.test/en/page",
        documentLang: "fr",
        sampledLanguage: "fr",
      },
    ];
    orchestratorState.verification = {
      status: "success",
      urlMatched: true,
      documentLangMatched: true,
      textSignalChanged: true,
      targetLanguage: "fr",
      confidence: 1,
    };
    orchestratorState.attempts = [];
    orchestratorState.invalidatedUrls = [];
    orchestratorState.promotedUrls = [];
    orchestratorState.selectedProviders = [];
    orchestratorState.metrics = [];
    orchestratorState.sleptMs = [];
  });

  it("prefers the native dom-click path before url and query fallbacks", async () => {
    let executedMode: string | null = null;
    orchestratorState.attempts = [
      {
        mode: "dom-click",
        navigation: false,
        canSwitchTo: async () => true,
        switchTo: async () => {
          executedMode = "dom-click";
        },
      },
      {
        mode: "url-path",
        navigation: true,
        canSwitchTo: async () => true,
        switchTo: async () => {
          executedMode = "url-path";
        },
        resolveTargetUrl: () => "https://example.test/fr/page",
      },
    ];

    const { switchPageLanguage } = await import("../orchestrator");
    const result = await switchPageLanguage("fr", {} as Document, "https://example.test/en/page");

    expect(result).toEqual(
      expect.objectContaining({
        status: "success",
        switchMode: "dom-click",
        targetLanguage: "fr",
      }),
    );
    expect(executedMode).toBe("dom-click");
    expect(orchestratorState.selectedProviders).toEqual(["native-site-switch"]);
  });

  it("returns unsupported when the target language is not natively available", async () => {
    orchestratorState.capability = {
      pageLang: "en",
      supportedLanguages: [
        { code: "en", label: "English", source: "site", available: true, active: true },
        { code: "fr", label: "French", source: "site", available: false },
      ],
      switchMode: "dom-click",
      confidence: 0.9,
    };
    orchestratorState.attempts = [
      {
        mode: "dom-click",
        navigation: false,
        canSwitchTo: async () => {
          throw new Error("Unsupported native targets must not attempt switching.");
        },
        switchTo: async () => undefined,
      },
    ];

    const { switchPageLanguage } = await import("../orchestrator");
    const result = await switchPageLanguage("fr", {} as Document, "https://example.test/en/page");

    expect(result).toEqual(
      expect.objectContaining({
        status: "unsupported",
        targetLanguage: "fr",
      }),
    );
    expect(orchestratorState.invalidatedUrls).toEqual([]);
  });

  it("invalidates a verified recipe when a matched native path can no longer verify", async () => {
    orchestratorState.cachedRecipe = {
      source: "verified",
    };
    orchestratorState.capability = {
      pageLang: "en",
      supportedLanguages: [
        { code: "en", label: "English", source: "site", available: true, active: true },
        { code: "fr", label: "French", source: "site", available: true },
      ],
      switchMode: "dom-click",
      confidence: 0.9,
      recipeMatched: true,
    };
    orchestratorState.verification = {
      status: "failed",
      urlMatched: false,
      documentLangMatched: false,
      textSignalChanged: false,
      targetLanguage: "fr",
      confidence: 0,
    };
    orchestratorState.attempts = [
      {
        mode: "dom-click",
        navigation: false,
        canSwitchTo: async () => true,
        switchTo: async () => undefined,
      },
    ];

    const { switchPageLanguage } = await import("../orchestrator");
    const result = await switchPageLanguage("fr", {} as Document, "https://example.test/en/page");

    expect(result).toEqual(
      expect.objectContaining({
        status: "failed",
        targetLanguage: "fr",
      }),
    );
    expect(orchestratorState.invalidatedUrls).toEqual(["https://example.test/en/page"]);
  });
});
