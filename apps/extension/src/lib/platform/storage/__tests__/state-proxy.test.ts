import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  storageLocalGet: vi.fn(),
  storageLocalSet: vi.fn(),
  storageLocalRemove: vi.fn(),
  sendStorageProxyMessage: vi.fn(),
}));

vi.mock("~/lib/platform/storage/local", () => ({
  storageLocalGet: mocks.storageLocalGet,
  storageLocalSet: mocks.storageLocalSet,
  storageLocalRemove: mocks.storageLocalRemove,
  sendStorageProxyMessage: mocks.sendStorageProxyMessage,
  shouldProxySharedStateMutation: () => true,
  updateExtensionStateViaProxy: (patch: unknown) =>
    mocks
      .sendStorageProxyMessage({
        type: "storage.local.proxy",
        payload: {
          operation: "extension-state.update",
          patch,
        },
      })
      .then((response: { data: unknown }) => response.data),
}));

vi.mock("~/lib/platform/storage/keys", () => ({
  STORAGE_KEYS: {
    state: "state",
    tabSessionState: "tab-session-state",
  },
  createLocalStorageItemKey: (key: string) => `local:${key}`,
}));

describe("shared state mutation proxying", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.storageLocalGet.mockResolvedValue({});
    mocks.storageLocalSet.mockResolvedValue(undefined);
    mocks.storageLocalRemove.mockResolvedValue(undefined);
    mocks.sendStorageProxyMessage.mockResolvedValue({
      ok: true,
      type: "storage.local.proxy",
      data: {
        lightweightMode: false,
      },
    });
  });

  it("routes extension state patches through background when running in a document context", async () => {
    vi.stubGlobal("document", {} as Document);
    vi.stubGlobal("browser", {
      runtime: {
        sendMessage: vi.fn(),
      },
    });

    const { updateExtensionState } = await import("../state");

    const result = await updateExtensionState({
      lightweightMode: false,
    });

    expect(mocks.sendStorageProxyMessage).toHaveBeenCalledWith({
      type: "storage.local.proxy",
      payload: {
        operation: "extension-state.update",
        patch: {
          lightweightMode: false,
        },
      },
    });
    expect(result).toEqual({
      lightweightMode: false,
    });

    vi.unstubAllGlobals();
  });
});
