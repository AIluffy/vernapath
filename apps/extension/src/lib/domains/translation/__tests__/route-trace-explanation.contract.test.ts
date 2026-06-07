import { describe, expect, it } from "vite-plus/test";
import { buildPageRouteExplanation } from "~/lib/domains/translation/route-trace";
import type { LatestRouteTrace } from "~/lib/domains/translation/types";

function createTrace(overrides: Partial<LatestRouteTrace> = {}): LatestRouteTrace {
  return {
    requestedTargetLanguage: "zh-CN",
    selectedProvider: "gateway",
    selectedTransport: "http-api",
    selectedProviderVariant: "https://gateway.example / gpt-4.1-mini",
    selectionReason: "Selected the provider that remained ready after local routes were skipped.",
    attempts: [
      {
        providerId: "webllm",
        transport: "browser-direct",
        state: "unsupported",
        available: false,
        pairSupported: true,
        reasonCode: "not-ready",
        stage: "route",
        reason: "WebLLM is unsupported in this browser runtime.",
      },
      {
        providerId: "gateway",
        transport: "http-api",
        state: "blocked",
        available: false,
        pairSupported: true,
        reasonCode: "blocked-by-policy",
        stage: "fallback",
        reason: "Hosted LLM routing is blocked by policy until remote routing is enabled.",
      },
    ],
    outcome: "translation-success",
    detail: "Fallback translation completed.",
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("route trace explanation", () => {
  it("keeps the selected provider human-readable and adds reason-code summaries for skipped attempts", () => {
    const explanation = buildPageRouteExplanation(createTrace());

    expect(explanation.selectedProvider).toBe("Hosted LLM routing");
    expect(explanation.mainExplanation).toContain("Hosted LLM routing");
    expect(explanation.attempts).toEqual([
      expect.objectContaining({
        reasonCode: "not-ready",
        humanReadable: "WebLLM: WebLLM is unsupported in this browser runtime.",
      }),
      expect.objectContaining({
        reasonCode: "blocked-by-policy",
        humanReadable: "Hosted LLM routing was blocked by policy, so the route skipped it.",
      }),
    ]);
    expect(explanation.supportingDetail).toContain("Transport http-api");
  });

  it("only mentions cache, batch, or restore in the main explanation when they changed the outcome", () => {
    const noMaterialEffect = buildPageRouteExplanation(
      createTrace({
        cacheHits: 0,
        cacheMisses: 2,
        executionMode: "single",
        outcome: "translation-success",
      }),
    );
    expect(noMaterialEffect.mainExplanation.toLowerCase()).not.toContain("cache");
    expect(noMaterialEffect.mainExplanation.toLowerCase()).not.toContain("batch");
    expect(noMaterialEffect.mainExplanation.toLowerCase()).not.toContain("restore");

    const materialEffect = buildPageRouteExplanation(
      createTrace({
        cacheHits: 1,
        executionMode: "provider-batch",
        executionHost: "offscreen",
        outcome: "restore-success",
        detail: "Fallback translation restored to original content.",
      }),
    );
    expect(materialEffect.mainExplanation).toContain("cache hit");
    expect(materialEffect.mainExplanation).toContain("batch");
    expect(materialEffect.mainExplanation).toContain("restore");
  });
});
