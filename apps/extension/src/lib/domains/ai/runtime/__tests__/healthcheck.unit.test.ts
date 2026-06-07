import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  reportSuppressedError: vi.fn(),
}));

vi.mock("~/lib/support/shared/errors", () => ({
  reportSuppressedError: mocks.reportSuppressedError,
}));

import { probeHttpEndpoint, readJsonWithTimeout } from "../healthcheck";

describe("AI runtime healthcheck helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mocks.fetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("can treat refused probe requests as offline without logging an error", async () => {
    mocks.fetch.mockRejectedValue(new TypeError("Failed to fetch"));

    const available = await probeHttpEndpoint("http://localhost:1234/v1", "/models", 250, {
      reportErrors: false,
    });

    expect(available).toBe(false);
    expect(mocks.reportSuppressedError).not.toHaveBeenCalled();
  });

  it("can treat failed JSON reads as empty without logging an error", async () => {
    mocks.fetch.mockRejectedValue(new TypeError("Failed to fetch"));

    const payload = await readJsonWithTimeout(
      "http://localhost:1234/v1/models",
      { method: "GET" },
      250,
      {
        reportErrors: false,
      },
    );

    expect(payload).toBeNull();
    expect(mocks.reportSuppressedError).not.toHaveBeenCalled();
  });
});
