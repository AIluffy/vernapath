import type { AiTranslateBatchInput } from "~/lib/domains/ai/types";
import { reportSuppressedError } from "~/lib/support/shared/errors";

interface IndexedTranslation {
  index?: unknown;
  text?: unknown;
}

interface BatchTranslationPayload {
  translations?: IndexedTranslation[];
}

export function createAiBatchTranslationPrompt(input: AiTranslateBatchInput): string {
  const sourceLine = input.sourceLang
    ? `Source language: ${input.sourceLang}`
    : "Source language: auto";
  const items = input.texts.map((text, index) => ({ index, text }));

  return [
    "Return a JSON object only with this shape:",
    '{"translations":[{"index":0,"text":"translated text"}]}',
    "Translate each item independently. Preserve each index exactly.",
    sourceLine,
    `Target language: ${input.targetLang}`,
    JSON.stringify({ items }),
  ].join("\n");
}

export function parseAiBatchTranslationResponse(
  rawText: string,
  sourceTexts: readonly string[],
): string[] | null {
  let payload: BatchTranslationPayload;
  try {
    payload = JSON.parse(rawText.trim()) as BatchTranslationPayload;
  } catch (error: unknown) {
    reportSuppressedError(
      "ai-translation-batch",
      "Failed to parse batch translation response.",
      error,
    );
    return null;
  }

  if (!Array.isArray(payload.translations)) {
    return null;
  }

  const translated: Array<string | undefined> = Array.from({ length: sourceTexts.length });
  for (const entry of payload.translations) {
    if (typeof entry.index !== "number" || typeof entry.text !== "string") {
      return null;
    }
    if (!Number.isInteger(entry.index) || entry.index < 0 || entry.index >= sourceTexts.length) {
      return null;
    }
    if (typeof translated[entry.index] === "string") {
      return null;
    }
    translated[entry.index] = entry.text;
  }

  for (let index = 0; index < sourceTexts.length; index += 1) {
    if (typeof translated[index] !== "string") {
      return null;
    }
  }

  return translated as string[];
}

export async function translateBatchWithFallback(
  input: AiTranslateBatchInput,
  generateBatch: (prompt: string) => Promise<string>,
  translateSingle: (text: string) => Promise<string>,
): Promise<string[]> {
  if (input.texts.length === 0) {
    return [];
  }

  try {
    const rawBatch = await generateBatch(createAiBatchTranslationPrompt(input));
    const parsed = parseAiBatchTranslationResponse(rawBatch, input.texts);
    if (parsed) {
      return parsed;
    }
  } catch (error: unknown) {
    reportSuppressedError(
      "ai-translation-batch",
      "Batch translation failed; falling back to single-text translation.",
      error,
    );
  }

  const translated: string[] = [];
  for (const text of input.texts) {
    translated.push(await translateSingle(text));
  }
  return translated;
}
