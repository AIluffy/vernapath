import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  reportSuppressedErrorOnce: vi.fn(),
}));

vi.mock("~/lib/support/shared/errors", () => ({
  reportSuppressedErrorOnce: mocks.reportSuppressedErrorOnce,
}));

afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("JSON resource cache", () => {
  it("falls back to in-memory storage when Cache API is unavailable", async () => {
    vi.stubGlobal("caches", undefined);
    const { readCachedJson, writeCachedJson } = await import("../json-resource-cache");

    await expect(
      readCachedJson("test:memory", "https://example.test/data.json"),
    ).resolves.toBeNull();

    await writeCachedJson("test:memory", "https://example.test/data.json", { ok: true });

    await expect(readCachedJson("test:memory", "https://example.test/data.json")).resolves.toEqual({
      ok: true,
    });
  });

  it("stores JSON responses in Cache API when available", async () => {
    const responses = new Map<string, Response>();
    const cache = {
      match: vi.fn(async (key: string) => responses.get(key)),
      put: vi.fn(async (key: string, response: Response) => {
        responses.set(key, response);
      }),
    };
    const cachesApi = {
      open: vi.fn(async () => cache),
    };
    vi.stubGlobal("caches", cachesApi);
    const { readCachedJson, writeCachedJson } = await import("../json-resource-cache");

    await writeCachedJson("test:cache-api", "https://example.test/data.json", {
      source: "cache-api",
    });

    await expect(
      readCachedJson("test:cache-api", "https://example.test/data.json"),
    ).resolves.toEqual({ source: "cache-api" });
    expect(cachesApi.open).toHaveBeenCalledWith("test:cache-api");
    expect(cache.put).toHaveBeenCalledOnce();
    expect(cache.match).toHaveBeenCalledWith("https://example.test/data.json");
  });

  it("does not fail writes when Cache API storage cannot be opened", async () => {
    vi.stubGlobal("caches", {
      open: vi.fn(async () => {
        throw new Error("cache unavailable");
      }),
    });
    const { readCachedJson, writeCachedJson } = await import("../json-resource-cache");

    await expect(
      writeCachedJson("test:cache-open-failure", "https://example.test/data.json", {
        ok: true,
      }),
    ).resolves.toBeUndefined();

    await expect(
      readCachedJson("test:cache-open-failure", "https://example.test/data.json"),
    ).resolves.toEqual({ ok: true });
    expect(mocks.reportSuppressedErrorOnce).toHaveBeenCalledWith(
      "json-resource-cache",
      "Failed to open Cache API storage.",
      expect.any(Error),
      {
        namespace: "test:cache-open-failure",
      },
    );
  });

  it("does not fail writes when Cache API put rejects", async () => {
    const cache = {
      match: vi.fn(async () => undefined),
      put: vi.fn(async () => {
        throw new Error("quota exceeded");
      }),
    };
    vi.stubGlobal("caches", {
      open: vi.fn(async () => cache),
    });
    const { readCachedJson, writeCachedJson } = await import("../json-resource-cache");

    await expect(
      writeCachedJson("test:cache-put-failure", "https://example.test/data.json", {
        source: "memory-fallback",
      }),
    ).resolves.toBeUndefined();

    await expect(
      readCachedJson("test:cache-put-failure", "https://example.test/data.json"),
    ).resolves.toEqual({ source: "memory-fallback" });
    expect(mocks.reportSuppressedErrorOnce).toHaveBeenCalledWith(
      "json-resource-cache",
      "Failed to write cached JSON.",
      expect.any(Error),
      {
        namespace: "test:cache-put-failure",
        key: "https://example.test/data.json",
      },
    );
  });

  it("falls back to in-memory data when Cache API read rejects", async () => {
    const cache = {
      match: vi.fn(async () => {
        throw new Error("match failed");
      }),
      put: vi.fn(async () => undefined),
    };
    vi.stubGlobal("caches", {
      open: vi.fn(async () => cache),
    });
    const { readCachedJson, writeCachedJson } = await import("../json-resource-cache");

    await writeCachedJson("test:cache-read-failure", "https://example.test/data.json", {
      source: "memory-after-read-failure",
    });

    await expect(
      readCachedJson("test:cache-read-failure", "https://example.test/data.json"),
    ).resolves.toEqual({ source: "memory-after-read-failure" });
    expect(mocks.reportSuppressedErrorOnce).toHaveBeenCalledWith(
      "json-resource-cache",
      "Failed to read cached JSON.",
      expect.any(Error),
      {
        namespace: "test:cache-read-failure",
        key: "https://example.test/data.json",
      },
    );
  });
});
