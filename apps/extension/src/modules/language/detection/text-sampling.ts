import type { DetectionProbeResult } from "~/modules/language/types";
import { normalizeWhitespace } from "~/modules/shared/utils";

const ENGLISH_STOPWORDS = ["the", "and", "you", "for", "with", "from"];
const PORTUGUESE_STOPWORDS = ["não", "para", "com", "uma", "que", "dos", "das"];

export function sampleVisibleText(
  element: HTMLElement | null | undefined,
  maxLength = 480,
): string | undefined {
  const text = normalizeWhitespace(element?.innerText ?? "").slice(0, maxLength);
  return text || undefined;
}

export function inferLanguageFromText(text: string | undefined): string | undefined {
  if (!text) {
    return undefined;
  }

  const normalizedText = text.toLowerCase();
  const hiraganaKatakanaCount = (normalizedText.match(/[\u3040-\u30ff]/g) ?? []).length;
  const hanCount = (normalizedText.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const portugueseHits = PORTUGUESE_STOPWORDS.filter((word) =>
    normalizedText.includes(word),
  ).length;
  const englishHits = ENGLISH_STOPWORDS.filter((word) => normalizedText.includes(word)).length;

  if (hiraganaKatakanaCount >= 2) {
    return "ja";
  }

  if (hanCount >= 4) {
    return "zh";
  }

  if (portugueseHits >= 2 || /[ãõçáéíóú]/i.test(normalizedText)) {
    return "pt-BR";
  }

  if (englishHits >= 2) {
    return "en";
  }

  return undefined;
}

export function detectTextSampleLanguage(documentRef: Document): DetectionProbeResult {
  const sample = sampleVisibleText(documentRef.body);
  const inferredLanguage = inferLanguageFromText(sample);

  return {
    detector: "text-sampling",
    languages: inferredLanguage ? [inferredLanguage] : [],
    confidence: inferredLanguage ? 0.46 : 0,
    metadata: sample ? { sample } : undefined,
  };
}
