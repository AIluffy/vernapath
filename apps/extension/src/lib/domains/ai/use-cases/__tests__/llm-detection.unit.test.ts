import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { AiSettings, ResolvedAiExecutionConfig } from "~/lib/domains/ai/types";
import type { LlmDetectorInputSummary } from "~/lib/support/shared/llm-detector-schema";

const mocks = vi.hoisted(() => ({
  generateWithResolvedAiProvider: vi.fn(),
  inspectAiGatewayCandidates: vi.fn(),
}));

vi.mock("~/lib/domains/ai/gateway", () => ({
  generateWithResolvedAiProvider: mocks.generateWithResolvedAiProvider,
  inspectAiGatewayCandidates: mocks.inspectAiGatewayCandidates,
}));

const webLlmCandidate: ResolvedAiExecutionConfig = {
  providerId: "webllm",
  providerLabel: "WebLLM",
  modelRef: "webllm/Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  modelId: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  catalogSource: "local-overlay",
  transport: "browser-direct",
  timeoutMs: 1_500,
};

const aiSettings: AiSettings = {
  smallModel: "webllm/Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  enabledProviders: ["webllm"],
  disabledProviders: [],
  providerOverrides: {},
  customProviders: {},
  retryCount: 0,
  timeoutMs: 1_500,
  catalogMaxAgeHours: 24,
};

const summary: LlmDetectorInputSummary = {
  url: "https://doc.rust-lang.org/book/foreword.html",
  aggregated: {
    pageLang: "en",
    switchMode: "unknown",
    confidence: 0.3,
    supportedLanguages: ["en"],
    conflictingDetectors: [],
    detectorHits: ["text-sampling"],
  },
  hreflang: [],
};

describe("inferLanguageCapabilityWithAiUseCase", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.inspectAiGatewayCandidates.mockResolvedValue([webLlmCandidate]);
    mocks.generateWithResolvedAiProvider.mockRejectedValue(
      new Error(
        "WebLLM can run here, but model Qwen2.5-1.5B-Instruct-q4f16_1-MLC is not loaded in the current extension runtime yet.",
      ),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports the same structured detection provider failure only once", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { inferLanguageCapabilityWithAiUseCase } = await import("../llm-detection");

    await inferLanguageCapabilityWithAiUseCase({
      settings: {
        llmRecipeAssistEnabled: true,
        ai: aiSettings,
      },
      summary,
    });
    await inferLanguageCapabilityWithAiUseCase({
      settings: {
        llmRecipeAssistEnabled: true,
        ai: aiSettings,
      },
      summary,
    });

    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});
