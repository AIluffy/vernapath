import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  browserSendMessage: vi.fn(),
  sendExtensionProtocolMessage: vi.fn(),
  storageGetItem: vi.fn(),
  storageSetItems: vi.fn(),
  storageRemoveItem: vi.fn(),
  storageRemoveItems: vi.fn(),
}));

vi.mock("wxt/utils/storage", () => ({
  storage: {
    getItem: mocks.storageGetItem,
    setItems: mocks.storageSetItems,
    removeItem: mocks.storageRemoveItem,
    removeItems: mocks.storageRemoveItems,
    snapshot: vi.fn(),
    getItems: vi.fn(),
  },
}));

vi.mock("~/lib/platform/messaging/core", () => ({
  sendExtensionProtocolMessage: mocks.sendExtensionProtocolMessage,
}));

describe("storage semantic commands", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.sendExtensionProtocolMessage.mockResolvedValue({
      ok: true,
      type: "storage.local.proxy",
      data: {},
    });
    vi.stubGlobal("browser", {
      runtime: {
        sendMessage: mocks.browserSendMessage,
      },
      storage: {
        local: {},
      },
    });
    mocks.storageGetItem.mockResolvedValue(undefined);
    mocks.storageSetItems.mockResolvedValue(undefined);
    mocks.storageRemoveItem.mockResolvedValue(undefined);
    mocks.storageRemoveItems.mockResolvedValue(undefined);
  });

  it("sends tab session updates through semantic commands", async () => {
    const { updateTabSessionViaProxy } = await import("~/lib/platform/storage/local");

    await updateTabSessionViaProxy(5, { url: "https://example.test" });

    expect(mocks.sendExtensionProtocolMessage).toHaveBeenCalledWith({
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

    expect(mocks.sendExtensionProtocolMessage).toHaveBeenNthCalledWith(1, {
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
    expect(mocks.sendExtensionProtocolMessage).toHaveBeenNthCalledWith(2, {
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

  it("uses the shared messaging envelope when only chrome runtime messaging is available", async () => {
    vi.stubGlobal("browser", undefined);
    vi.stubGlobal("chrome", {
      runtime: {
        sendMessage: mocks.browserSendMessage,
      },
      storage: {
        local: {},
      },
    });
    const { updateTabSessionViaProxy } = await import("~/lib/platform/storage/local");

    await updateTabSessionViaProxy(8, { title: "Chrome only" });

    expect(mocks.browserSendMessage).not.toHaveBeenCalled();
    expect(mocks.sendExtensionProtocolMessage).toHaveBeenCalledWith({
      type: "storage.local.proxy",
      payload: {
        operation: "tab-session.update",
        tabId: 8,
        patch: {
          title: "Chrome only",
        },
      },
    });
  });

  it("keeps primitive compatibility helpers on WXT local storage", async () => {
    const { storageLocalGet, storageLocalSet, storageLocalRemove } =
      await import("~/lib/platform/storage/local");

    mocks.storageGetItem.mockResolvedValue({ lightweightMode: true });

    await storageLocalSet({ state: { lightweightMode: true } });
    await expect(storageLocalGet("state")).resolves.toEqual({
      state: {
        lightweightMode: true,
      },
    });
    await storageLocalRemove("state");

    expect(mocks.storageSetItems).toHaveBeenCalledWith([
      {
        key: "local:state",
        value: {
          lightweightMode: true,
        },
      },
    ]);
    expect(mocks.storageGetItem).toHaveBeenCalledWith("local:state");
    expect(mocks.storageRemoveItem).toHaveBeenCalledWith("local:state");
    expect(mocks.browserSendMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          operation: "set",
        }),
      }),
    );
  });

  it("uses local-prefixed WXT keys while preserving raw storage keys", async () => {
    const { storageLocalSet, storageLocalRemove } = await import("~/lib/platform/storage/local");

    await storageLocalSet({
      "page-language-switcher:state": {
        lightweightMode: true,
      },
      "page-language-switcher:logs": null,
    });
    await storageLocalRemove(["page-language-switcher:state", "page-language-switcher:logs"]);

    expect(mocks.storageSetItems).toHaveBeenCalledWith([
      {
        key: "local:page-language-switcher:state",
        value: {
          lightweightMode: true,
        },
      },
    ]);
    expect(mocks.storageRemoveItems).toHaveBeenNthCalledWith(1, [
      "local:page-language-switcher:logs",
    ]);
    expect(mocks.storageRemoveItems).toHaveBeenNthCalledWith(2, [
      "local:page-language-switcher:state",
      "local:page-language-switcher:logs",
    ]);
  });
});
