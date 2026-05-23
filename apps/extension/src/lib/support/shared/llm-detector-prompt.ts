import type { LlmDetectorInputSummary } from "~/lib/support/shared/llm-detector-schema";

export function buildLlmDetectorSystemPrompt(): string {
  return [
    "You are assisting a browser extension that detects native language switchers on webpages.",
    "You are not the primary detector.",
    "Only supplement heuristic evidence when confidence is low or conflicting.",
    "Prefer explicit DOM candidates, hreflang alternates, and locale URL/query evidence over guesswork.",
    "Return one concise JSON object only, with no markdown fences or prose.",
  ].join(" ");
}

export function buildLlmDetectorUserPrompt(summary: LlmDetectorInputSummary): string {
  return JSON.stringify(
    {
      task: "Infer whether this page has a native language switcher and provide selector hints when useful.",
      constraints: [
        "Do not invent unsupported languages.",
        "Prefer explicit DOM and URL evidence over guesswork.",
        "Use unknown when evidence is weak.",
        "If the page does not clearly expose a switcher, return hasLanguageSwitcher=false and keep supportedLanguages conservative.",
        "Only return selector hints that are directly supported by the supplied evidence.",
      ],
      outputRequirements: [
        "Return strict JSON only.",
        "Keep reasoning short and evidence-based.",
        "Do not add keys outside the schema.",
      ],
      summary,
      schema: {
        hasLanguageSwitcher: "boolean",
        currentLanguage: "string | undefined",
        supportedLanguages: "string[]",
        switchMode: "url-path | query-param | dom-click | hreflang | unknown",
        triggerSelectorHint: "string | undefined",
        itemSelectorHint: "string | undefined",
        localeMap: "Record<string, string>",
        confidence: "number",
        reasoning: "string[]",
      },
    },
    null,
    2,
  );
}
