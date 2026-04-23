import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  createOllama: vi.fn(),
  generateText: vi.fn(),
  getSettings: vi.fn(),
  fetchWithTimeout: vi.fn(),
  readJsonWithTimeout: vi.fn(),
  setStoredAiProviderState: vi.fn(),
}));

vi.mock("ollama-ai-provider-v2", () => ({
  createOllama: mocks.createOllama,
}));

vi.mock("ai", () => ({
  generateText: mocks.generateText,
}));

vi.mock("~/lib/platform/storage/settings", () => ({
  getSettings: mocks.getSettings,
}));

vi.mock("~/lib/domains/ai/runtime/healthcheck", () => ({
  normalizeBaseUrl: (baseUrl?: string, fallback = "http://127.0.0.1:11434") =>
    (baseUrl || fallback).replace(/\/+$/, ""),
  fetchWithTimeout: mocks.fetchWithTimeout,
  readJsonWithTimeout: mocks.readJsonWithTimeout,
}));

vi.mock("~/lib/domains/ai/runtime/model-state", () => ({
  setStoredAiProviderState: mocks.setStoredAiProviderState,
}));

import { DEFAULT_OLLAMA_BASE_URL, inspectOllamaEndpoint, ollamaAiProvider } from "../ollama";

describe("ollama ai provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("browser", {
      runtime: {
        getURL: () => "chrome-extension://test-extension-id/",
      },
    });
    mocks.getSettings.mockResolvedValue({
      ollamaBaseUrl: DEFAULT_OLLAMA_BASE_URL,
      preferredOllamaModel: "",
    });
    mocks.readJsonWithTimeout.mockResolvedValue(null);
  });

  it("reports a clear message when Ollama blocks the extension origin", async () => {
    mocks.fetchWithTimeout.mockResolvedValue({
      ok: false,
      status: 403,
    });

    const inspection = await inspectOllamaEndpoint(DEFAULT_OLLAMA_BASE_URL);

    expect(inspection.available).toBe(false);
    expect(inspection.message).toContain("403 Forbidden");
    expect(inspection.message).toContain("OLLAMA_ORIGINS");
    expect(inspection.message).toContain("chrome-extension://test-extension-id");
  });

  it("fails readiness checks with the same forbidden-origin guidance", async () => {
    mocks.fetchWithTimeout.mockResolvedValue({
      ok: false,
      status: 403,
    });

    await expect(ollamaAiProvider.ensureReady?.()).rejects.toThrow(/OLLAMA_ORIGINS/);
  });
});
