import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  captureDashboardTargetTab: vi.fn(),
  openOrFocusDashboardPage: vi.fn(),
  registerOllamaCorsBypassRule: vi.fn(),
  registerBackgroundHandlers: vi.fn(),
  logger: {
    info: vi.fn(),
    error: vi.fn(),
  },
  installedListener: null as ((details: { reason: string }) => void) | null,
  actionListener: null as ((tab: { id?: number }) => void) | null,
  updatedListener: null as
    | ((
        tabId: number,
        changeInfo: { status?: string },
        tab: { url?: string; title?: string },
      ) => void)
    | null,
}));

vi.mock("~/lib/platform/runtime/dashboard-target", () => ({
  captureDashboardTargetTab: mocks.captureDashboardTargetTab,
}));

vi.mock("~/lib/domains/language/orchestrator", () => ({
  DEFAULT_FALLBACK_LANGUAGE_CODES: ["en"],
}));

vi.mock("~/lib/platform/browser/dashboard-page", () => ({
  openOrFocusDashboardPage: mocks.openOrFocusDashboardPage,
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
    mocks.actionListener = null;
    mocks.updatedListener = null;
    mocks.captureDashboardTargetTab.mockResolvedValue(undefined);
    mocks.openOrFocusDashboardPage.mockResolvedValue(undefined);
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
      action: {
        onClicked: {
          addListener: vi.fn((listener: (tab: { id?: number }) => void) => {
            mocks.actionListener = listener;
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
    await import("../background");

    expect(mocks.registerOllamaCorsBypassRule).toHaveBeenCalledTimes(1);
    expect(mocks.installedListener).not.toBeNull();
    mocks.installedListener?.({ reason: "install" });

    expect(mocks.openOrFocusDashboardPage).not.toHaveBeenCalled();
  });

  it("opens the dashboard from the browser action click", async () => {
    await import("../background");

    expect(mocks.actionListener).not.toBeNull();
    mocks.actionListener?.({ id: 7 });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mocks.captureDashboardTargetTab).toHaveBeenCalledWith({ id: 7 });
    expect(mocks.openOrFocusDashboardPage).toHaveBeenCalledWith("dashboard");
  });
});
