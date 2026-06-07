import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  sendStorageProxyMessage: vi.fn(),
  getExtensionState: vi.fn(),
  updateExtensionState: vi.fn(),
}));

vi.mock("~/lib/platform/storage/local", () => ({
  sendStorageProxyMessage: mocks.sendStorageProxyMessage,
  shouldProxySharedStateMutation: () => true,
  upsertAiProviderStateViaProxy: (state: unknown) =>
    mocks.sendStorageProxyMessage({
      type: "storage.local.proxy",
      payload: {
        operation: "ai-provider-state.upsert",
        state,
      },
    }),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getExtensionState: mocks.getExtensionState,
  updateExtensionState: mocks.updateExtensionState,
}));

describe("ai provider state proxying", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getExtensionState.mockResolvedValue({
      lightweightMode: true,
      aiProviderStates: {},
    });
    mocks.updateExtensionState.mockResolvedValue(undefined);
    mocks.sendStorageProxyMessage.mockResolvedValue({
      ok: true,
      type: "storage.local.proxy",
      data: {},
    });
  });

  it("routes ai provider state upserts through background in document contexts", async () => {
    vi.stubGlobal("document", {} as Document);
    vi.stubGlobal("browser", {
      runtime: {
        sendMessage: vi.fn(),
      },
    });

    const { setStoredAiProviderState } = await import("../model-state");

    await setStoredAiProviderState({
      id: "gateway",
      status: "ready",
      message: "Configured",
      available: true,
      updatedAt: Date.now(),
    });

    expect(mocks.sendStorageProxyMessage).toHaveBeenCalledWith({
      type: "storage.local.proxy",
      payload: {
        operation: "ai-provider-state.upsert",
        state: expect.objectContaining({
          id: "gateway",
          status: "ready",
        }),
      },
    });

    vi.unstubAllGlobals();
  });
});
