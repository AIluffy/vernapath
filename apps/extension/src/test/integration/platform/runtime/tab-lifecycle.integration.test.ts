import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  clearFallbackTranslationSnapshot: vi.fn(),
  reportSuppressedError: vi.fn(),
  updatedListener: null as
    | ((
        tabId: number,
        changeInfo: { status?: string; title?: string; url?: string },
        tab: { title?: string; url?: string },
      ) => void)
    | null,
}));

vi.mock("~/lib/platform/runtime/fallback-session", () => ({
  clearFallbackTranslationSnapshot: mocks.clearFallbackTranslationSnapshot,
}));

vi.mock("~/lib/support/shared/errors", () => ({
  reportSuppressedError: mocks.reportSuppressedError,
}));

import { registerTabRuntimeLifecycleHandlers } from "~/lib/platform/runtime/tab-lifecycle";

async function flushPromises() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("tab runtime lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updatedListener = null;
    mocks.clearFallbackTranslationSnapshot.mockResolvedValue(null);
    vi.stubGlobal("browser", {
      tabs: {
        onUpdated: {
          addListener: vi.fn(
            (
              listener: (
                tabId: number,
                changeInfo: { status?: string; title?: string; url?: string },
                tab: { title?: string; url?: string },
              ) => void,
            ) => {
              mocks.updatedListener = listener;
            },
          ),
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("clears translated fallback snapshots when a tab starts loading", async () => {
    registerTabRuntimeLifecycleHandlers();

    mocks.updatedListener?.(
      12,
      {
        status: "loading",
        url: "https://example.test/docs",
      },
      {
        title: "Example",
      },
    );
    await flushPromises();

    expect(mocks.clearFallbackTranslationSnapshot).toHaveBeenCalledWith({
      tabId: 12,
      url: "https://example.test/docs",
      title: "Example",
    });
  });

  it("ignores non-loading tab updates", async () => {
    registerTabRuntimeLifecycleHandlers();

    mocks.updatedListener?.(
      12,
      {
        status: "complete",
        url: "https://example.test/docs",
      },
      {
        title: "Example",
      },
    );
    await flushPromises();

    expect(mocks.clearFallbackTranslationSnapshot).not.toHaveBeenCalled();
  });
});
