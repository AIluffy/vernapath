import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  sendStorageProxyMessage: vi.fn(),
  getStoredCapabilityCache: vi.fn(),
  setStoredCapabilityCache: vi.fn(),
  getStoredRecipeCache: vi.fn(),
  setStoredRecipeCache: vi.fn(),
  incrementMetric: vi.fn(),
}));

vi.mock("~/lib/platform/storage/local", () => ({
  sendStorageProxyMessage: mocks.sendStorageProxyMessage,
  shouldProxySharedStateMutation: () => true,
  upsertCapabilityCacheViaProxy: async (url: string, capability: unknown, probes: unknown[] = []) =>
    mocks.sendStorageProxyMessage({
      type: "storage.local.proxy",
      payload: {
        operation: "capability-cache.upsert",
        url,
        capability,
        probes,
      },
    }),
  upsertRecipeCacheViaProxy: async (
    url: string,
    capability: unknown,
    probes: unknown[],
    options?: Record<string, unknown>,
  ) =>
    mocks.sendStorageProxyMessage({
      type: "storage.local.proxy",
      payload: {
        operation: "recipe-cache.upsert",
        url,
        capability,
        probes,
        options,
      },
    }),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredCapabilityCache: mocks.getStoredCapabilityCache,
  setStoredCapabilityCache: mocks.setStoredCapabilityCache,
  getStoredRecipeCache: mocks.getStoredRecipeCache,
  setStoredRecipeCache: mocks.setStoredRecipeCache,
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  incrementMetric: mocks.incrementMetric,
}));

vi.mock("~/utils", () => ({
  clamp: (value: number) => value,
  uniqueBy: <T>(items: T[]) => items,
}));

vi.mock("~/lib/domains/language/normalization/locale-matcher", () => ({
  getLocaleLabel: (locale: string) => locale,
}));

describe("language cache proxying", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.sendStorageProxyMessage.mockResolvedValue({
      ok: true,
      type: "storage.local.proxy",
      data: {},
    });
    mocks.getStoredCapabilityCache.mockResolvedValue({});
    mocks.getStoredRecipeCache.mockResolvedValue({});
    mocks.setStoredCapabilityCache.mockResolvedValue(undefined);
    mocks.setStoredRecipeCache.mockResolvedValue(undefined);
  });

  it("routes capability cache writes through background in document contexts", async () => {
    vi.stubGlobal("document", {} as Document);
    vi.stubGlobal("browser", {
      runtime: {
        sendMessage: vi.fn(),
      },
    });

    const { setCachedCapability } = await import("../capability-cache");

    await setCachedCapability("https://example.test/docs/page", {
      supportedLanguages: [],
      confidence: 0.8,
      switchMode: "dom-click",
      capabilitySource: "heuristic",
    });

    expect(mocks.sendStorageProxyMessage).toHaveBeenCalledWith({
      type: "storage.local.proxy",
      payload: {
        operation: "capability-cache.upsert",
        url: "https://example.test/docs/page",
        capability: expect.objectContaining({
          confidence: 0.8,
          switchMode: "dom-click",
        }),
        probes: [],
      },
    });

    vi.unstubAllGlobals();
  });

  it("routes recipe cache writes through background in document contexts", async () => {
    vi.stubGlobal("document", {} as Document);
    vi.stubGlobal("browser", {
      runtime: {
        sendMessage: vi.fn(),
      },
    });

    const { setCachedRecipe } = await import("../recipe-cache");

    await setCachedRecipe(
      "https://example.test/docs/page",
      {
        pageLang: "en",
        supportedLanguages: [
          {
            code: "en",
            label: "English",
            source: "site",
            available: true,
            active: true,
          },
        ],
        switchMode: "dom-click",
        confidence: 0.9,
        capabilitySource: "heuristic",
      },
      [],
      {
        enabled: true,
      },
    );

    expect(mocks.sendStorageProxyMessage).toHaveBeenCalledWith({
      type: "storage.local.proxy",
      payload: {
        operation: "recipe-cache.upsert",
        url: "https://example.test/docs/page",
        capability: expect.objectContaining({
          pageLang: "en",
          confidence: 0.9,
        }),
        probes: [],
        options: {
          enabled: true,
        },
      },
    });

    vi.unstubAllGlobals();
  });
});
