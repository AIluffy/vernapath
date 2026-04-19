import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  browserSendMessage: vi.fn(),
}));

describe("storage semantic commands", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.browserSendMessage.mockResolvedValue({
      ok: true,
      type: "storage.local.proxy",
      data: {},
    });
    vi.stubGlobal("browser", {
      runtime: {
        sendMessage: mocks.browserSendMessage,
      },
    });
  });

  it("sends tab session updates through semantic commands", async () => {
    const { updateTabSessionViaProxy } = await import("~/lib/platform/storage/local");

    await updateTabSessionViaProxy(5, { url: "https://example.test" });

    expect(mocks.browserSendMessage).toHaveBeenCalledWith({
      type: "storage.local.proxy",
      payload: {
        operation: "tab-session.update",
        tabId: 5,
        patch: {
          url: "https://example.test",
        },
      },
    });
  });

  it("sends recipe and capability cache commands through semantic operations", async () => {
    const { upsertCapabilityCacheViaProxy, upsertRecipeCacheViaProxy } =
      await import("~/lib/platform/storage/local");

    await upsertCapabilityCacheViaProxy("https://example.test/docs", {
      supportedLanguages: [],
      confidence: 0.7,
      switchMode: "dom-click",
    });
    await upsertRecipeCacheViaProxy(
      "https://example.test/docs",
      {
        pageLang: "en",
        supportedLanguages: [],
        confidence: 0.9,
        switchMode: "dom-click",
      },
      [],
    );

    expect(mocks.browserSendMessage).toHaveBeenNthCalledWith(1, {
      type: "storage.local.proxy",
      payload: {
        operation: "capability-cache.upsert",
        url: "https://example.test/docs",
        capability: expect.objectContaining({
          confidence: 0.7,
          switchMode: "dom-click",
        }),
        probes: [],
      },
    });
    expect(mocks.browserSendMessage).toHaveBeenNthCalledWith(2, {
      type: "storage.local.proxy",
      payload: {
        operation: "recipe-cache.upsert",
        url: "https://example.test/docs",
        capability: expect.objectContaining({
          pageLang: "en",
          confidence: 0.9,
        }),
        probes: [],
        options: undefined,
      },
    });
  });

  it("keeps primitive compatibility commands available", async () => {
    const { storageLocalSet, storageLocalRemove } = await import("~/lib/platform/storage/local");

    await storageLocalSet({ state: { lightweightMode: true } });
    await storageLocalRemove("state");

    expect(mocks.browserSendMessage).toHaveBeenNthCalledWith(1, {
      type: "storage.local.proxy",
      payload: {
        operation: "set",
        items: {
          state: {
            lightweightMode: true,
          },
        },
      },
    });
    expect(mocks.browserSendMessage).toHaveBeenNthCalledWith(2, {
      type: "storage.local.proxy",
      payload: {
        operation: "remove",
        keys: "state",
      },
    });
  });
});
