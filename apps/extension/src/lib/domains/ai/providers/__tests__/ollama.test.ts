import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  createOllama: vi.fn(),
  generateText: vi.fn(),
  getTranslationSettings: vi.fn(),
  getProviderSettingsEntry: vi.fn(),
  fetchWithTimeout: vi.fn(),
  readJsonWithTimeout: vi.fn(),
  setStoredAiProviderState: vi.fn(),
  reportSuppressedError: vi.fn(),
}));

vi.mock("ollama-ai-provider-v2", () => ({
  createOllama: mocks.createOllama,
}));

vi.mock("ai", () => ({
  generateText: mocks.generateText,
}));

vi.mock("~/lib/domains/translation/settings-store", () => ({
  getTranslationSettings: mocks.getTranslationSettings,
  getProviderSettingsEntry: mocks.getProviderSettingsEntry,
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

vi.mock("~/lib/support/shared/errors", () => ({
  reportSuppressedError: mocks.reportSuppressedError,
}));

vi.mock("~/lib/support/shared/logger", () => ({
  createLogger: () => ({
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  }),
}));

import {
  DEFAULT_OLLAMA_BASE_URL,
  inspectOllamaEndpoint,
  normalizeOllamaRootBaseUrl,
  ollamaAiProvider,
} from "../ollama";

function createTranslationSettings({
  baseUrl = DEFAULT_OLLAMA_BASE_URL,
  model = "",
  contextWindow,
}: {
  baseUrl?: string;
  model?: string;
  contextWindow?: number;
} = {}) {
  return {
    fallbackTranslation: {
      selection: {
        selectedProviderId: "ollama",
      },
      providerConfigs: {
        ollama: {
          baseUrl,
          model,
          contextWindow,
        },
      },
    },
  };
}

describe("ollama ai provider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("browser", {
      runtime: {
        getURL: () => "chrome-extension://test-extension-id/",
      },
    });
    mocks.getTranslationSettings.mockResolvedValue(createTranslationSettings());
    mocks.getProviderSettingsEntry.mockImplementation(
      (settings: ReturnType<typeof createTranslationSettings>, providerId: "ollama") =>
        settings.fallbackTranslation.providerConfigs[providerId],
    );
    mocks.readJsonWithTimeout.mockResolvedValue(null);
  });

  function mockReadyOllamaEndpoint(model = "llama3.2:3b") {
    mocks.fetchWithTimeout.mockImplementation(
      mockFetchForUrls({
        "/api/version": { ok: true, status: 200 },
        "/api/chat": { ok: true, status: 200 },
        "/api/tags": { ok: true, status: 200 },
      }),
    );
    mocks.readJsonWithTimeout.mockResolvedValue({
      models: [{ name: model }],
    });
    mocks.createOllama.mockReturnValue({
      chat: vi.fn(() => ({ provider: "ollama-model" })),
    });
    mocks.generateText.mockResolvedValue({
      text: "引言",
      response: { modelId: model },
    });
  }

  function mockFetchForUrls(responses: Record<string, { ok: boolean; status: number }>) {
    return (input: string) => {
      for (const [urlPattern, resp] of Object.entries(responses)) {
        if (typeof input === "string" && input.includes(urlPattern)) {
          return Promise.resolve(resp);
        }
      }
      return Promise.resolve({ ok: true, status: 200 });
    };
  }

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

  it("uses the version endpoint as the status-only connectivity signal", async () => {
    mocks.fetchWithTimeout.mockImplementation(
      mockFetchForUrls({
        "/api/version": { ok: true, status: 200 },
        "/api/chat": { ok: false, status: 403 },
        "/api/tags": { ok: true, status: 200 },
      }),
    );
    mocks.readJsonWithTimeout.mockResolvedValue({
      models: [{ name: "test-model" }],
    });

    const inspection = await inspectOllamaEndpoint(DEFAULT_OLLAMA_BASE_URL);
    const requestedUrls = mocks.fetchWithTimeout.mock.calls.map((call) => call[0]);

    expect(inspection.available).toBe(true);
    expect(requestedUrls[0]).toBe(`${DEFAULT_OLLAMA_BASE_URL}/api/version`);
    expect(requestedUrls).not.toContain(`${DEFAULT_OLLAMA_BASE_URL}/api/chat`);
  });

  it("normalizes Ollama API endpoints back to the server root", () => {
    expect(normalizeOllamaRootBaseUrl("http://localhost:11434/api")).toBe("http://localhost:11434");
    expect(normalizeOllamaRootBaseUrl("http://localhost:11434/api/")).toBe(
      "http://localhost:11434",
    );
  });

  it("inspects downloaded and running model metadata with readable sizes", async () => {
    mocks.fetchWithTimeout.mockImplementation(
      mockFetchForUrls({
        "/api/version": { ok: true, status: 200 },
      }),
    );
    mocks.readJsonWithTimeout.mockImplementation(async (url: string) => {
      if (url.includes("/api/tags")) {
        return {
          models: [
            {
              name: "qwen3:8b",
              size: 5_230_190_592,
              digest: "sha256:qwen",
              modified_at: "2026-05-30T00:00:00.000Z",
            },
          ],
        };
      }

      if (url.includes("/api/ps")) {
        return {
          models: [
            {
              name: "qwen3:8b",
              size: 5_230_190_592,
              size_vram: 1_073_741_824,
              expires_at: "2026-05-30T01:00:00.000Z",
            },
          ],
        };
      }

      return { models: [] };
    });

    const inspection = await inspectOllamaEndpoint("http://localhost:11434/api");

    expect(inspection.baseUrl).toBe(DEFAULT_OLLAMA_BASE_URL);
    expect(inspection.models).toEqual(["qwen3:8b"]);
    expect(inspection.downloadedModels).toEqual([
      expect.objectContaining({
        name: "qwen3:8b",
        sizeBytes: 5_230_190_592,
        sizeLabel: "4.87 GB",
      }),
    ]);
    expect(inspection.runningModels).toEqual([
      expect.objectContaining({
        name: "qwen3:8b",
        sizeVramBytes: 1_073_741_824,
        sizeVramLabel: "1 GB",
      }),
    ]);
  });

  it("keeps Ollama reachable when the local server is started without pulled models", async () => {
    mocks.fetchWithTimeout.mockImplementation(
      mockFetchForUrls({
        "/api/version": { ok: true, status: 200 },
      }),
    );
    mocks.readJsonWithTimeout.mockResolvedValue({
      models: [],
    });

    const inspection = await inspectOllamaEndpoint(DEFAULT_OLLAMA_BASE_URL);

    expect(inspection.available).toBe(true);
    expect(inspection.models).toEqual([]);
    expect(inspection.message).toContain("Pull a model first");
  });

  it("treats a refused local endpoint as offline without logging the failed probe", async () => {
    mocks.fetchWithTimeout.mockRejectedValue(new TypeError("Failed to fetch"));

    const inspection = await inspectOllamaEndpoint(DEFAULT_OLLAMA_BASE_URL);

    expect(inspection.available).toBe(false);
    expect(inspection.message).toContain(DEFAULT_OLLAMA_BASE_URL);
    expect(mocks.fetchWithTimeout).toHaveBeenCalledTimes(1);
    expect(mocks.fetchWithTimeout).toHaveBeenCalledWith(
      `${DEFAULT_OLLAMA_BASE_URL}/api/version`,
      { method: "GET" },
      expect.any(Number),
    );
    expect(mocks.reportSuppressedError).not.toHaveBeenCalled();
  });

  it("does not POST to chat during a status-only endpoint inspection", async () => {
    mocks.fetchWithTimeout.mockImplementation(
      mockFetchForUrls({
        "/api/version": { ok: true, status: 200 },
        "/api/chat": { ok: false, status: 400 },
        "/api/tags": { ok: true, status: 200 },
      }),
    );
    mocks.readJsonWithTimeout.mockResolvedValue({
      models: [{ name: "test-model" }],
    });

    const inspection = await inspectOllamaEndpoint(DEFAULT_OLLAMA_BASE_URL);
    const requestedUrls = mocks.fetchWithTimeout.mock.calls.map((call) => call[0]);

    expect(inspection.available).toBe(true);
    expect(requestedUrls[0]).toBe(`${DEFAULT_OLLAMA_BASE_URL}/api/version`);
    expect(requestedUrls).not.toContain(`${DEFAULT_OLLAMA_BASE_URL}/api/chat`);
  });

  it("keeps translation language metadata out of the user text", async () => {
    mockReadyOllamaEndpoint();

    const result = await ollamaAiProvider.translate({
      sourceLang: "en",
      targetLang: "zh-CN",
      text: "Introduction",
      model: "llama3.2:3b",
    });

    expect(result.text).toBe("引言");
    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining("zh-CN"),
        messages: [{ role: "user", content: "Introduction" }],
      }),
    );
    const request = mocks.generateText.mock.calls[0]?.[0] as {
      messages?: Array<{ content: string }>;
    };
    expect(request.messages?.[0]?.content).not.toContain("Target language");
    expect(request.messages?.[0]?.content).not.toContain("Source language");
  });

  it("passes configured context window size to Ollama chat models", async () => {
    mockReadyOllamaEndpoint();

    await ollamaAiProvider.generate({
      prompt: "Introduction",
      model: "llama3.2:3b",
      contextWindow: 8192,
    });

    expect(mocks.createOllama.mock.results[0]?.value.chat).toHaveBeenCalledWith("llama3.2:3b", {
      options: {
        num_ctx: 8192,
      },
    });
  });

  it("reuses the resolved config when checking readiness for generation", async () => {
    mockReadyOllamaEndpoint();

    await ollamaAiProvider.generate({
      prompt: "Introduction",
      model: "llama3.2:3b",
    });

    expect(mocks.getTranslationSettings).toHaveBeenCalledTimes(1);
  });
});
