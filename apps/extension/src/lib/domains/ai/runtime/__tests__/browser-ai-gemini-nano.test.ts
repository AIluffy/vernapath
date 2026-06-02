import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  browserAI: vi.fn(),
  doesBrowserSupportBrowserAI: vi.fn(),
  generateText: vi.fn(),
}));

vi.mock("@browser-ai/core", () => ({
  browserAI: mocks.browserAI,
  doesBrowserSupportBrowserAI: mocks.doesBrowserSupportBrowserAI,
}));

vi.mock("ai", () => ({
  generateText: mocks.generateText,
}));

import {
  generateWithBrowserAiGeminiNano,
  getBrowserAiGeminiNanoRuntimeState,
  translateWithBrowserAiGeminiNano,
} from "../browser-ai-gemini-nano";

describe("browser-ai Gemini Nano runtime", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.doesBrowserSupportBrowserAI.mockReturnValue(true);
    mocks.browserAI.mockReturnValue({
      availability: vi.fn(async () => "available"),
    });
    mocks.generateText.mockResolvedValue({
      text: "bonjour",
      response: {
        modelId: "text",
      },
    });
  });

  it("checks Gemini Nano availability through browserAI()", async () => {
    const browserAiModel = {
      availability: vi.fn(async () => "available-after-download"),
    };
    mocks.browserAI.mockReturnValue(browserAiModel);

    const state = await getBrowserAiGeminiNanoRuntimeState();

    expect(mocks.browserAI).toHaveBeenCalledWith();
    expect(browserAiModel.availability).toHaveBeenCalledOnce();
    expect(state).toEqual(
      expect.objectContaining({
        state: "ready",
        model: "gemini-nano",
        supported: true,
        host: "offscreen",
        transport: "external",
        progressLabel:
          "Chrome embedded Gemini Nano is available and may be downloaded on first use.",
      }),
    );
  });

  it("reports unsupported when Browser AI is not exposed", async () => {
    mocks.doesBrowserSupportBrowserAI.mockReturnValue(false);

    const state = await getBrowserAiGeminiNanoRuntimeState();

    expect(mocks.browserAI).not.toHaveBeenCalled();
    expect(state).toEqual(
      expect.objectContaining({
        state: "unsupported",
        model: "gemini-nano",
        supported: false,
        lastError: "Chrome embedded Gemini Nano is not exposed in this browser context.",
      }),
    );
  });

  it("keeps Gemini Nano route-ready when browserAI preflight reports unavailable", async () => {
    const browserAiModel = {
      availability: vi.fn(async () => "unavailable"),
    };
    mocks.browserAI.mockReturnValue(browserAiModel);

    const state = await getBrowserAiGeminiNanoRuntimeState();

    expect(mocks.browserAI).toHaveBeenCalledWith();
    expect(browserAiModel.availability).toHaveBeenCalledOnce();
    expect(state).toEqual(
      expect.objectContaining({
        state: "ready",
        model: "gemini-nano",
        supported: true,
        progressLabel:
          "Chrome embedded Gemini Nano will be invoked through browserAI(); Browser AI preflight reported unavailable.",
      }),
    );
  });

  it("generates text with the AI SDK browserAI model", async () => {
    const browserAiModel = {
      availability: vi.fn(async () => "available"),
    };
    mocks.browserAI.mockReturnValue(browserAiModel);

    await expect(
      generateWithBrowserAiGeminiNano({
        system: "Translate tersely.",
        prompt: "Target language: fr\nSource language: en\nhello",
        generation: {
          kind: "translation",
          temperature: 0.2,
          topP: 0.8,
          maxTokens: 120,
          stop: ["\n\n"],
        },
      }),
    ).resolves.toEqual({
      text: "bonjour",
      providerId: "webllm",
      model: "gemini-nano",
      raw: {
        modelId: "text",
      },
    });

    expect(mocks.browserAI).toHaveBeenCalledWith();
    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: browserAiModel,
        system: "Translate tersely.",
        messages: [{ role: "user", content: "Target language: fr\nSource language: en\nhello" }],
        temperature: 0.2,
        topP: 0.8,
        maxOutputTokens: 120,
        stopSequences: ["\n\n"],
      }),
    );
  });

  it("translates with the configured prompt and returns only the generated text", async () => {
    await expect(
      translateWithBrowserAiGeminiNano({
        sourceLang: "en",
        targetLang: "fr",
        text: "hello",
        prompt: "Translate tersely.",
      }),
    ).resolves.toEqual({
      text: "bonjour",
      providerId: "webllm",
      model: "gemini-nano",
    });

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining("Translate tersely."),
        messages: [{ role: "user", content: "hello" }],
      }),
    );
    const request = mocks.generateText.mock.calls[0]?.[0] as {
      system?: string;
      messages?: Array<{ content: string }>;
    };
    expect(request.system).toContain("Target language: fr.");
    expect(request.system).toContain("Source language: en.");
    expect(request.system).toContain("Translate only the user message.");
    expect(request.system).not.toContain("Additional user instruction");
    expect(request.messages?.[0]?.content).not.toContain("Target language");
    expect(request.messages?.[0]?.content).not.toContain("Source language");
  });
});
