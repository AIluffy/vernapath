import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  sendStorageProxyMessage: vi.fn(),
  getStoredTabSessionStates: vi.fn(),
  setStoredTabSessionStates: vi.fn(),
}));

vi.mock("~/lib/platform/storage/local", () => ({
  sendStorageProxyMessage: mocks.sendStorageProxyMessage,
  shouldProxySharedStateMutation: () => true,
  updateTabSessionViaProxy: (tabId: number, patch: unknown) =>
    mocks
      .sendStorageProxyMessage({
        type: "storage.local.proxy",
        payload: {
          operation: "tab-session.update",
          tabId,
          patch,
        },
      })
      .then((response: { data: unknown }) => response.data),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredTabSessionStates: mocks.getStoredTabSessionStates,
  setStoredTabSessionStates: mocks.setStoredTabSessionStates,
}));

describe("tab session proxying", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getStoredTabSessionStates.mockResolvedValue({});
    mocks.setStoredTabSessionStates.mockResolvedValue(undefined);
    mocks.sendStorageProxyMessage.mockResolvedValue({
      ok: true,
      type: "storage.local.proxy",
      data: {
        tabId: 22,
        url: "https://example.test",
        lastUpdatedAt: "2026-04-18T00:00:00.000Z",
      },
    });
  });

  it("routes tab session updates through background when running in a document context", async () => {
    vi.stubGlobal("document", {} as Document);
    vi.stubGlobal("browser", {
      runtime: {
        sendMessage: vi.fn(),
      },
    });

    const { updateTabSessionState } = await import("~/lib/platform/runtime/session-state");

    const result = await updateTabSessionState(22, {
      url: "https://example.test",
    });

    expect(mocks.sendStorageProxyMessage).toHaveBeenCalledWith({
      type: "storage.local.proxy",
      payload: {
        operation: "tab-session.update",
        tabId: 22,
        patch: {
          url: "https://example.test",
        },
      },
    });
    expect(result).toEqual({
      tabId: 22,
      url: "https://example.test",
      lastUpdatedAt: "2026-04-18T00:00:00.000Z",
    });

    vi.unstubAllGlobals();
  });
});
