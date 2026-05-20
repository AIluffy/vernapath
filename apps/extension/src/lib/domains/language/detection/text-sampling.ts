import type { DetectionProbeResult } from "~/lib/domains/language/types";
import { isInsideExtensionUi } from "~/lib/platform/dom/extension-ui";
import { normalizeWhitespace } from "~/utils";

const ENGLISH_STOPWORDS = ["the", "and", "you", "for", "with", "from"];
const PORTUGUESE_STOPWORDS = ["não", "para", "com", "uma", "que", "dos", "das"];
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const SKIPPED_TEXT_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);

function collectVisibleText(node: Node, chunks: string[], maxLength: number): void {
  if (chunks.join(" ").length >= maxLength) {
    return;
  }

  if (node.nodeType === TEXT_NODE) {
    chunks.push(node.nodeValue ?? "");
    return;
  }

  if (node.nodeType !== ELEMENT_NODE) {
    return;
  }

  const element = node as HTMLElement;
  if (isInsideExtensionUi(element) || SKIPPED_TEXT_TAGS.has(element.tagName)) {
    return;
  }

  const childNodes = Array.from(element.childNodes ?? []);
  if (childNodes.length === 0) {
    chunks.push(element.innerText ?? "");
    return;
  }

  for (const child of childNodes) {
    collectVisibleText(child, chunks, maxLength);
  }
}

export function sampleVisibleText(
  element: HTMLElement | null | undefined,
  maxLength = 480,
): string | undefined {
  if (!element) {
    return undefined;
  }

  if (typeof element.nodeType !== "number") {
    const text = normalizeWhitespace(element.innerText ?? "").slice(0, maxLength);
    return text || undefined;
  }

  const chunks: string[] = [];
  collectVisibleText(element, chunks, maxLength);
  const text = normalizeWhitespace(chunks.join(" ")).slice(0, maxLength);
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

function estimateLanguageConfidence(
  language: string | undefined,
  text: string | undefined,
): number {
  if (!language || !text) {
    return 0;
  }

  const normalizedText = text.toLowerCase();
  const hiraganaKatakanaCount = (normalizedText.match(/[\u3040-\u30ff]/g) ?? []).length;
  const hanCount = (normalizedText.match(/[\u4e00-\u9fff]/g) ?? []).length;

  if (language === "ja") {
    if (hiraganaKatakanaCount >= 12) {
      return 0.86;
    }

    if (hiraganaKatakanaCount >= 8) {
      return 0.62;
    }

    return 0.38;
  }

  if (language === "zh") {
    if (hanCount >= 12) {
      return 0.84;
    }

    if (hanCount >= 8) {
      return 0.62;
    }

    return 0.38;
  }

  if (language === "pt-BR") {
    return 0.62;
  }

  if (language === "en") {
    return 0.52;
  }

  return 0.46;
}

export function detectTextSampleLanguage(documentRef: Document): DetectionProbeResult {
  const sample = sampleVisibleText(documentRef.body);
  const inferredLanguage = inferLanguageFromText(sample);
  const confidence = estimateLanguageConfidence(inferredLanguage, sample);

  return {
    detector: "text-sampling",
    languages: inferredLanguage ? [inferredLanguage] : [],
    confidence,
    metadata: sample ? { sample } : undefined,
  };
}
