import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  registerOllamaCorsBypassRule: vi.fn(),
  registerBackgroundHandlers: vi.fn(),
  logger: {
    info: vi.fn(),
    error: vi.fn(),
  },
  installedListener: null as ((details: { reason: string }) => void) | null,
  updatedListener: null as
    | ((
        tabId: number,
        changeInfo: { status?: string },
        tab: { url?: string; title?: string },
      ) => void)
    | null,
}));

vi.mock("~/lib/domains/language/orchestrator", () => ({
  DEFAULT_FALLBACK_LANGUAGE_CODES: ["en"],
}));

vi.mock("~/lib/platform/browser/ollama-cors", () => ({
  registerOllamaCorsBypassRule: mocks.registerOllamaCorsBypassRule,
}));

vi.mock("~/lib/platform/messaging/background-handlers", () => ({
  registerBackgroundHandlers: mocks.registerBackgroundHandlers,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => mocks.logger,
}));

describe("background entrypoint", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.installedListener = null;
    mocks.updatedListener = null;
    mocks.registerOllamaCorsBypassRule.mockResolvedValue(undefined);
    mocks.registerBackgroundHandlers.mockReturnValue(undefined);

    vi.stubGlobal("defineBackground", (setup: () => void) => {
      setup();
      return {};
    });
    vi.stubGlobal("browser", {
      runtime: {
        id: "test-extension",
        onInstalled: {
          addListener: vi.fn((listener: (details: { reason: string }) => void) => {
            mocks.installedListener = listener;
          }),
        },
      },
      tabs: {
        onUpdated: {
          addListener: vi.fn(
            (
              listener: (
                tabId: number,
                changeInfo: { status?: string },
                tab: { url?: string; title?: string },
              ) => void,
            ) => {
              mocks.updatedListener = listener;
            },
          ),
        },
      },
    });
  });

  it("does not open the dashboard when the extension is installed", async () => {
    await import("~/entrypoints/background");

    expect(mocks.registerOllamaCorsBypassRule).toHaveBeenCalledTimes(1);
    expect(mocks.installedListener).not.toBeNull();
    mocks.installedListener?.({ reason: "install" });
  });

  it("uses the toolbar popup instead of a direct browser action click handler", async () => {
    await import("~/entrypoints/background");

    expect(mocks.logger.info).toHaveBeenCalledWith("Toolbar popup registered");
  });
});
