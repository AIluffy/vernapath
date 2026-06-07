import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  readJsonWithTimeout: vi.fn(),
}));

vi.mock("~/lib/domains/ai/runtime/healthcheck", () => ({
  normalizeBaseUrl: (baseUrl?: string, fallback = "http://localhost:1234/v1") =>
    (baseUrl || fallback).replace(/\/+$/, ""),
  readJsonWithTimeout: mocks.readJsonWithTimeout,
}));

import { inspectLmStudioEndpoint, listLmStudioModels } from "../lmstudio-models";

describe("LM Studio model endpoint inspection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readJsonWithTimeout.mockResolvedValue(null);
  });

  it("checks only the LM Studio API model endpoint quietly when LM Studio is not running", async () => {
    const inspection = await inspectLmStudioEndpoint("http://localhost:1234/v1");

    expect(inspection.available).toBe(false);
    expect(mocks.readJsonWithTimeout).toHaveBeenCalledTimes(1);
    expect(mocks.readJsonWithTimeout).toHaveBeenCalledWith(
      "http://localhost:1234/api/v1/models",
      { method: "GET" },
      undefined,
      { reportErrors: false },
    );
  });

  it("lists models through the LM Studio API model endpoint", async () => {
    mocks.readJsonWithTimeout.mockResolvedValue({
      models: [{ type: "llm", key: "qwen2.5-7b-instruct" }],
    });

    const models = await listLmStudioModels("http://localhost:1234/v1");

    expect(models).toEqual(["qwen2.5-7b-instruct"]);
    expect(mocks.readJsonWithTimeout).toHaveBeenCalledOnce();
    expect(mocks.readJsonWithTimeout).toHaveBeenCalledWith(
      "http://localhost:1234/api/v1/models",
      { method: "GET" },
      undefined,
      { reportErrors: false },
    );
  });
});
