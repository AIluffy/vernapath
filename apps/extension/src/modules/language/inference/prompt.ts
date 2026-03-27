import type { LlmDetectorInputSummary } from "~/modules/language/inference/schema";

export function buildLlmDetectorSystemPrompt(): string {
  return [
    "You are assisting a browser extension that detects native language switchers on webpages.",
    "You are not the primary detector.",
    "Only supplement heuristic evidence when confidence is low or conflicting.",
    "Return a concise JSON object that follows the requested schema.",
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
