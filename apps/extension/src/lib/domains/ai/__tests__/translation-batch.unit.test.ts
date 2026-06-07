import { describe, expect, it, vi } from "vite-plus/test";
import {
  createAiBatchTranslationPrompt,
  parseAiBatchTranslationResponse,
  translateBatchWithFallback,
} from "../translation-batch";

describe("AI translation batch helpers", () => {
  it("creates an indexed JSON-only prompt", () => {
    const prompt = createAiBatchTranslationPrompt({
      sourceLang: "en",
      targetLang: "zh-CN",
      texts: ["Hello", "World"],
    });

    expect(prompt).toContain('"index":0');
    expect(prompt).toContain('"text":"Hello"');
    expect(prompt).toContain("Return a JSON object only");
  });

  it("parses JSON object responses while preserving input order", () => {
    const parsed = parseAiBatchTranslationResponse(
      '{"translations":[{"index":1,"text":"世界"},{"index":0,"text":"你好"}]}',
      ["Hello", "World"],
    );

    expect(parsed).toEqual(["你好", "世界"]);
  });

  it("returns null when the response cannot satisfy every input", () => {
    expect(
      parseAiBatchTranslationResponse('{"translations":[{"index":0,"text":"你好"}]}', [
        "Hello",
        "World",
      ]),
    ).toBeNull();
  });

  it("returns null for malformed or invalid translation payloads", () => {
    expect(parseAiBatchTranslationResponse("not json", ["Hello"])).toBeNull();
    expect(
      parseAiBatchTranslationResponse(
        '{"translations":[{"index":0,"text":"first"},{"index":0,"text":"second"}]}',
        ["Hello"],
      ),
    ).toBeNull();
    expect(
      parseAiBatchTranslationResponse('{"translations":[{"index":1,"text":"你好"}]}', ["Hello"]),
    ).toBeNull();
    expect(
      parseAiBatchTranslationResponse('{"translations":[{"index":0.5,"text":"你好"}]}', ["Hello"]),
    ).toBeNull();
    expect(
      parseAiBatchTranslationResponse('{"translations":[{"index":0,"text":42}]}', ["Hello"]),
    ).toBeNull();
  });

  it("returns an empty result without calling generators for empty input", async () => {
    const generateBatch = vi.fn(async () => {
      throw new Error("unexpected batch call");
    });
    const translateSingle = vi.fn(async () => {
      throw new Error("unexpected single call");
    });

    const result = await translateBatchWithFallback(
      { sourceLang: "en", targetLang: "zh-CN", texts: [] },
      generateBatch,
      translateSingle,
    );

    expect(result).toEqual([]);
    expect(generateBatch).not.toHaveBeenCalled();
    expect(translateSingle).not.toHaveBeenCalled();
  });

  it("falls back to single translation calls when batch output is malformed", async () => {
    const generateBatch = vi.fn(async () => "not json");
    const translateSingle = vi.fn(async (text: string) => `single:${text}`);

    const result = await translateBatchWithFallback(
      { sourceLang: "en", targetLang: "zh-CN", texts: ["Hello", "World"] },
      generateBatch,
      translateSingle,
    );

    expect(result).toEqual(["single:Hello", "single:World"]);
    expect(generateBatch).toHaveBeenCalledOnce();
    expect(translateSingle).toHaveBeenCalledTimes(2);
  });

  it("falls back to single translation calls when batch generation fails", async () => {
    const generateBatch = vi.fn(async () => {
      throw new Error("batch failed");
    });
    const translateSingle = vi.fn(async (text: string) => `single:${text}`);

    const result = await translateBatchWithFallback(
      { sourceLang: "en", targetLang: "zh-CN", texts: ["Hello", "World"] },
      generateBatch,
      translateSingle,
    );

    expect(result).toEqual(["single:Hello", "single:World"]);
    expect(generateBatch).toHaveBeenCalledOnce();
    expect(translateSingle).toHaveBeenCalledTimes(2);
  });
});
