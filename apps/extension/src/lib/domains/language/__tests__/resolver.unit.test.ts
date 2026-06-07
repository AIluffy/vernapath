import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getCapabilityCacheSnapshot: vi.fn(),
  hydrateCapabilityFromRecipeCache: vi.fn(),
  persistResolvedCapability: vi.fn(),
  readCachedCapability: vi.fn(),
  deriveCapabilityFromProbes: vi.fn(),
  collectDetectionProbes: vi.fn(),
  decideLlmEscalation: vi.fn(),
  inferLanguageCapabilityWithLlm: vi.fn(),
  getResolvedRuntimePolicy: vi.fn(),
  getRuntimePolicySettings: vi.fn(),
  getTabSessionState: vi.fn(),
  incrementMetric: vi.fn(),
  recordDetectorSummary: vi.fn(),
  recordDuration: vi.fn(),
}));

vi.mock("~/lib/domains/language/capability-cache", () => ({
  getCapabilityCacheSnapshot: mocks.getCapabilityCacheSnapshot,
}));

vi.mock("~/lib/domains/language/capability-persistence", () => ({
  hydrateCapabilityFromRecipeCache: mocks.hydrateCapabilityFromRecipeCache,
  persistResolvedCapability: mocks.persistResolvedCapability,
  readCachedCapability: mocks.readCachedCapability,
}));

vi.mock("~/lib/domains/language/capability-derivation", () => ({
  deriveCapabilityFromProbes: mocks.deriveCapabilityFromProbes,
}));

vi.mock("~/lib/domains/language/probe-collection", () => ({
  collectDetectionProbes: mocks.collectDetectionProbes,
}));

vi.mock("~/lib/domains/language/llm-escalation", () => ({
  createLlmProbe: vi.fn(() => null),
  decideLlmEscalation: mocks.decideLlmEscalation,
  reconcileCapabilityWithLlm: vi.fn(),
}));

vi.mock("~/lib/domains/language/inference/llm-detector", () => ({
  inferLanguageCapabilityWithLlm: mocks.inferLanguageCapabilityWithLlm,
}));

vi.mock("~/lib/support/runtime-policy", () => ({
  getResolvedRuntimePolicy: mocks.getResolvedRuntimePolicy,
  getRuntimePolicySettings: mocks.getRuntimePolicySettings,
  resolveRuntimePolicy: vi.fn((settings) => settings.policy),
}));

vi.mock("~/lib/platform/runtime/session-state", () => ({
  getTabSessionState: mocks.getTabSessionState,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: vi.fn(() => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  })),
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  incrementMetric: mocks.incrementMetric,
  recordDetectorSummary: mocks.recordDetectorSummary,
  recordDuration: mocks.recordDuration,
}));

const defaultSettings = {
  recipeCacheEnabled: true,
  policy: null,
};

const defaultPolicy = {
  diagnostics: {
    cacheEnabled: true,
  },
  translation: {
    recipeCacheEnabled: true,
    recipeCacheTtlHours: 168,
    minConfidenceForSkippingLlm: 0.74,
    llmRecipeAssistEnabled: true,
  },
};

describe("resolveSiteLanguageCapability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getRuntimePolicySettings.mockResolvedValue(defaultSettings);
    mocks.getResolvedRuntimePolicy.mockResolvedValue(defaultPolicy);
    mocks.getTabSessionState.mockResolvedValue(null);
    mocks.readCachedCapability.mockReturnValue(null);
    mocks.collectDetectionProbes.mockReturnValue([
      {
        detector: "text-sampling",
        languages: ["zh"],
        confidence: 0.78,
      },
    ]);
    mocks.deriveCapabilityFromProbes.mockReturnValue({
      pageLang: "zh",
      supportedLanguages: [],
      switchMode: "unknown",
      confidence: 0.78,
    });
    mocks.hydrateCapabilityFromRecipeCache.mockResolvedValue({
      pageLang: "en",
      supportedLanguages: [],
      switchMode: "unknown",
      confidence: 0.92,
      capabilitySource: "recipe",
    });
    mocks.decideLlmEscalation.mockReturnValue({
      shouldEscalate: false,
      reason: "heuristic is sufficient",
      conflictingDetectors: [],
      actionableSwitchModes: [],
    });
    mocks.persistResolvedCapability.mockResolvedValue(undefined);
  });

  it("bypasses recipe hydration when a fresh resolve is requested", async () => {
    const { resolveSiteLanguageCapability } = await import("../resolver");
    const documentRef = {} as Document;

    const capability = await resolveSiteLanguageCapability(
      documentRef,
      "https://example.test/products",
      {
        forceFresh: true,
      },
    );

    expect(mocks.hydrateCapabilityFromRecipeCache).not.toHaveBeenCalled();
    expect(capability.pageLang).toBe("zh");
  });

  it("does not reuse a normal in-flight resolve for a fresh resolve request", async () => {
    const { resolveSiteLanguageCapability } = await import("../resolver");
    const documentRef = {} as Document;
    const url = "https://example.test/products";
    let releaseRecipe: (() => void) | undefined;

    mocks.hydrateCapabilityFromRecipeCache.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseRecipe = () =>
            resolve({
              pageLang: "en",
              supportedLanguages: [],
              switchMode: "unknown",
              confidence: 0.92,
              capabilitySource: "recipe",
            });
        }),
    );

    const normalResolve = resolveSiteLanguageCapability(documentRef, url, {
      useRecipeCache: true,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const freshResolve = resolveSiteLanguageCapability(documentRef, url, {
      forceFresh: true,
    });

    releaseRecipe?.();

    await expect(freshResolve).resolves.toMatchObject({ pageLang: "zh" });
    await normalResolve;
  });

  it("uses the pre-fallback capability for translated fallback pages even on fresh resolves", async () => {
    const { resolveSiteLanguageCapability } = await import("../resolver");
    const documentRef = {} as Document;
    const url = "https://example.test/products";

    mocks.getTabSessionState.mockResolvedValue({
      tabId: 12,
      url,
      fallbackTranslationState: "translated",
      fallbackTranslationTarget: "zh",
      fallbackTranslationSourceLanguage: "en",
      preFallbackCapability: {
        pageLang: "en",
        supportedLanguages: [],
        switchMode: "unknown",
        confidence: 0.91,
      },
      preFallbackCapabilityAt: "2026-06-02T00:00:00.000Z",
      lastUpdatedAt: "2026-06-02T00:00:00.000Z",
    });

    const capability = await resolveSiteLanguageCapability(documentRef, url, {
      tabId: 12,
      forceFresh: true,
    });

    expect(capability.pageLang).toBe("en");
    expect(mocks.collectDetectionProbes).not.toHaveBeenCalled();
    expect(mocks.hydrateCapabilityFromRecipeCache).not.toHaveBeenCalled();
  });

  it("recovers legacy translated fallback pages from the route trace source language", async () => {
    const { resolveSiteLanguageCapability } = await import("../resolver");
    const documentRef = {} as Document;
    const url = "https://example.test/products";

    mocks.getTabSessionState.mockResolvedValue({
      tabId: 12,
      url,
      fallbackTranslationState: "translated",
      fallbackTranslationTarget: "zh",
      lastCapability: {
        pageLang: "zh",
        supportedLanguages: [],
        switchMode: "unknown",
        confidence: 0.78,
      },
      lastCapabilityAt: "2026-06-02T00:00:00.000Z",
      latestRouteTrace: {
        requestedSourceLanguage: "en",
        requestedTargetLanguage: "zh",
        attempts: [],
        outcome: "translation-success",
        updatedAt: "2026-06-02T00:00:00.000Z",
      },
      lastUpdatedAt: "2026-06-02T00:00:00.000Z",
    });

    const capability = await resolveSiteLanguageCapability(documentRef, url, {
      tabId: 12,
      forceFresh: true,
    });

    expect(capability.pageLang).toBe("en");
    expect(mocks.collectDetectionProbes).not.toHaveBeenCalled();
  });

  it("keeps translated fallback source when only the URL hash changes", async () => {
    const { resolveSiteLanguageCapability } = await import("../resolver");
    const documentRef = {} as Document;

    mocks.getTabSessionState.mockResolvedValue({
      tabId: 12,
      url: "https://example.test/products",
      fallbackTranslationState: "translated",
      fallbackTranslationTarget: "zh",
      fallbackTranslationSourceLanguage: "en",
      preFallbackCapability: {
        pageLang: "en",
        supportedLanguages: [],
        switchMode: "unknown",
        confidence: 0.91,
      },
      preFallbackCapabilityAt: "2026-06-02T00:00:00.000Z",
      lastUpdatedAt: "2026-06-02T00:00:00.000Z",
    });

    const capability = await resolveSiteLanguageCapability(
      documentRef,
      "https://example.test/products#overview",
      {
        tabId: 12,
        forceFresh: true,
      },
    );

    expect(capability.pageLang).toBe("en");
    expect(mocks.collectDetectionProbes).not.toHaveBeenCalled();
  });
});
