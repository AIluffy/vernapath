import { describe, expect, it } from "vite-plus/test";
import {
  createNativeRouteTrace,
  createRestoreResultTrace,
  summarizeLatestRouteTrace,
} from "../route-trace";

describe("route-trace helpers", () => {
  it("creates native success traces with idle DOM state", () => {
    const trace = createNativeRouteTrace({
      targetLanguage: "zh-CN",
      outcome: "native-success",
      detail: "Native switch completed successfully.",
    });

    expect(trace.selectedProvider).toBe("native-site-switch");
    expect(trace.domTranslationState).toBe("idle");
    expect(trace.outcome).toBe("native-success");
  });

  it("creates restore success traces from an existing fallback trace", () => {
    const trace = createRestoreResultTrace(
      {
        requestedTargetLanguage: "zh-CN",
        selectedProvider: "ollama",
        selectedTransport: "http-api",
        selectionReason: "Selected Ollama because it is ready.",
        attempts: [],
        outcome: "translation-success",
        domTranslationState: "translated",
        updatedAt: new Date().toISOString(),
      },
      true,
    );

    expect(trace?.outcome).toBe("restore-success");
    expect(trace?.selectedProvider).toBe("ollama");
    expect(trace?.domTranslationState).toBe("idle");
  });

  it("preserves webllm provider identity during restore success", () => {
    const trace = createRestoreResultTrace(
      {
        requestedTargetLanguage: "ja",
        selectedProvider: "webllm",
        selectedTransport: "browser-direct",
        selectionReason: "Selected WebLLM because it is ready in the offscreen runtime.",
        attempts: [],
        outcome: "translation-success",
        domTranslationState: "translated",
        updatedAt: new Date().toISOString(),
      },
      true,
    );

    expect(trace?.outcome).toBe("restore-success");
    expect(trace?.selectedProvider).toBe("webllm");
    expect(trace?.selectedTransport).toBe("browser-direct");
    expect(trace?.domTranslationState).toBe("idle");
  });

  it("summarizes route traces into readable text", () => {
    const summary = summarizeLatestRouteTrace({
      requestedTargetLanguage: "fr",
      selectedProvider: "libretranslate",
      selectedTransport: "browser-direct",
      selectionReason: "Selected LibreTranslate because the curated adapter is ready.",
      attempts: [],
      cacheHits: 2,
      cacheMisses: 1,
      outcome: "translation-success",
      updatedAt: new Date().toISOString(),
    });

    expect(summary).toContain("Libretranslate");
    expect(summary).toContain("Selected LibreTranslate because the curated adapter is ready.");
    expect(summary).toContain("2 cache hits");
  });
});
