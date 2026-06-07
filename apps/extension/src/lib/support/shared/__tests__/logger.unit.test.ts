import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  getStoredRecentLogs: vi.fn(),
  setStoredRecentLogs: vi.fn(),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredRecentLogs: mocks.getStoredRecentLogs,
  setStoredRecentLogs: mocks.setStoredRecentLogs,
}));

describe("recent log persistence", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.setStoredRecentLogs.mockResolvedValue(undefined);
  });

  it("hydrates stored logs before appending a new runtime event", async () => {
    mocks.getStoredRecentLogs.mockResolvedValue([
      {
        id: "existing-log",
        createdAt: "2026-04-18T00:00:00.000Z",
        level: "warn",
        scope: "background",
        message: "Existing warning",
      },
    ]);

    const { createLogger, getRecentLogEvents } = await import("../logger");

    createLogger("resolver").info("New event", {
      host: "example.test",
    });

    const events = await getRecentLogEvents();

    expect(events).toHaveLength(2);
    expect(events[0]).toEqual(
      expect.objectContaining({
        level: "info",
        scope: "resolver",
        message: "New event",
        payload: {
          host: "example.test",
        },
      }),
    );
    expect(events[1]).toEqual(
      expect.objectContaining({
        id: "existing-log",
        message: "Existing warning",
      }),
    );
    expect(mocks.setStoredRecentLogs).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          id: "existing-log",
        }),
        expect.objectContaining({
          scope: "resolver",
          message: "New event",
        }),
      ]),
    );
  });
});
