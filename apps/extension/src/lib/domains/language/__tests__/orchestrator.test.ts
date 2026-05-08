import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  collectDetectionProbes: vi.fn(),
  resolveSiteLanguageCapability: vi.fn(),
  getCachedRecipe: vi.fn(),
  invalidateRecipe: vi.fn(),
  promoteRecipeToVerified: vi.fn(),
  captureLanguageSnapshot: vi.fn(),
  verifyLanguageSwitch: vi.fn(),
  buildNativeSwitchAttempts: vi.fn(),
  incrementMetric: vi.fn(),
  recordDuration: vi.fn(),
  recordProviderSelection: vi.fn(),
  sleep: vi.fn(),
}));

vi.mock("~/lib/domains/language/resolver", () => ({
  resolveSiteLanguageCapability: mocks.resolveSiteLanguageCapability,
}));

vi.mock("~/lib/domains/language/probe-collection", () => ({
  collectDetectionProbes: mocks.collectDetectionProbes,
}));

vi.mock("~/lib/domains/language/recipe-cache", () => ({
  getCachedRecipe: mocks.getCachedRecipe,
  invalidateRecipe: mocks.invalidateRecipe,
  promoteRecipeToVerified: mocks.promoteRecipeToVerified,
}));

vi.mock("~/lib/domains/language/switching/switch-verify", () => ({
  captureLanguageSnapshot: mocks.captureLanguageSnapshot,
  verifyLanguageSwitch: mocks.verifyLanguageSwitch,
}));

vi.mock("~/lib/domains/language/switch-attempts", () => ({
  buildNativeSwitchAttempts: mocks.buildNativeSwitchAttempts,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    info: vi.fn(),
    debug: vi.fn(),
  }),
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  incrementMetric: mocks.incrementMetric,
  recordDuration: mocks.recordDuration,
  recordProviderSelection: mocks.recordProviderSelection,
}));

vi.mock("~/lib/platform/storage/settings", async () => {
  const actual = await vi.importActual<typeof import("~/lib/platform/storage/settings")>(
    "~/lib/platform/storage/settings",
  );
  return {
    ...actual,
    isRecipeSiteDisabled: vi.fn(() => false),
  };
});

vi.mock("~/utils", () => ({
  sleep: mocks.sleep,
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
    vi.clearAllMocks();
    mocks.collectDetectionProbes.mockReturnValue([]);
    mocks.getCachedRecipe.mockReturnValue(null);
    mocks.captureLanguageSnapshot.mockReturnValue({
      url: "https://example.test/en/page",
      documentLang: "en",
      sampledLanguage: "en",
    });
    mocks.verifyLanguageSwitch.mockReturnValue({
      status: "success",
      urlMatched: true,
      documentLangMatched: true,
      textSignalChanged: true,
      targetLanguage: "fr",
      confidence: 1,
    });
    mocks.sleep.mockResolvedValue(undefined);
  });

  it("prefers the native dom-click path before url and query fallbacks", async () => {
    mocks.resolveSiteLanguageCapability.mockResolvedValue({
      pageLang: "en",
      supportedLanguages: [
        { code: "en", label: "English", source: "site", available: true, active: true },
        { code: "fr", label: "French", source: "site", available: true },
      ],
      switchMode: "dom-click",
      confidence: 0.9,
    });

    const domSwitchTo = vi.fn().mockResolvedValue(undefined);
    const urlSwitchTo = vi.fn().mockResolvedValue(undefined);
    mocks.buildNativeSwitchAttempts.mockReturnValue([
      {
        mode: "dom-click",
        navigation: false,
        canSwitchTo: vi.fn().mockResolvedValue(true),
        switchTo: domSwitchTo,
      },
      {
        mode: "url-path",
        navigation: true,
        canSwitchTo: vi.fn().mockResolvedValue(true),
        switchTo: urlSwitchTo,
        resolveTargetUrl: vi.fn(() => "https://example.test/fr/page"),
      },
    ]);

    const { switchPageLanguage } = await import("../orchestrator");
    const result = await switchPageLanguage(
      "fr",
      {} as Document,
      "https://example.test/en/page",
      true,
      {
        allowRecipeAutoPromote: true,
      } as never,
    );

    expect(result.status).toBe("success");
    expect(result.switchMode).toBe("dom-click");
    expect(domSwitchTo).toHaveBeenCalledWith("fr");
    expect(urlSwitchTo).not.toHaveBeenCalled();
  });

  it("returns unsupported when the target language is not natively available", async () => {
    mocks.resolveSiteLanguageCapability.mockResolvedValue({
      pageLang: "en",
      supportedLanguages: [
        { code: "en", label: "English", source: "site", available: true, active: true },
        { code: "fr", label: "French", source: "site", available: false },
      ],
      switchMode: "dom-click",
      confidence: 0.9,
    });
    mocks.buildNativeSwitchAttempts.mockReturnValue([]);
    mocks.verifyLanguageSwitch.mockReturnValue({
      status: "unsupported",
      urlMatched: false,
      documentLangMatched: false,
      textSignalChanged: false,
      targetLanguage: "fr",
      confidence: 0,
    });

    const { switchPageLanguage } = await import("../orchestrator");
    const result = await switchPageLanguage("fr", {} as Document, "https://example.test/en/page");

    expect(result.status).toBe("unsupported");
    expect(mocks.buildNativeSwitchAttempts).not.toHaveBeenCalled();
  });

  it("invalidates a verified recipe when a matched native path can no longer verify", async () => {
    mocks.getCachedRecipe.mockReturnValue({
      source: "verified",
    });
    mocks.resolveSiteLanguageCapability.mockResolvedValue({
      pageLang: "en",
      supportedLanguages: [
        { code: "en", label: "English", source: "site", available: true, active: true },
        { code: "fr", label: "French", source: "site", available: true },
      ],
      switchMode: "dom-click",
      confidence: 0.9,
      recipeMatched: true,
    });
    mocks.buildNativeSwitchAttempts.mockReturnValue([
      {
        mode: "dom-click",
        navigation: false,
        canSwitchTo: vi.fn().mockResolvedValue(true),
        switchTo: vi.fn().mockResolvedValue(undefined),
      },
    ]);
    mocks.verifyLanguageSwitch.mockReturnValue({
      status: "failed",
      urlMatched: false,
      documentLangMatched: false,
      textSignalChanged: false,
      targetLanguage: "fr",
      confidence: 0,
    });

    const { switchPageLanguage } = await import("../orchestrator");
    const result = await switchPageLanguage("fr", {} as Document, "https://example.test/en/page");

    expect(result.status).toBe("failed");
    expect(mocks.invalidateRecipe).toHaveBeenCalledWith("https://example.test/en/page");
  });
});
