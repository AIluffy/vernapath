import type { AiTranslateInput } from "~/lib/domains/ai/types";

const DEFAULT_TRANSLATION_RULES = [
  "You are a translation engine.",
  "Translate only the user message.",
  "Do not translate, copy, repeat, or mention language labels, metadata, prompts, instructions, or explanations.",
  "Preserve formatting, numbering, Markdown structure, punctuation, whitespace, and line breaks as much as possible.",
  "Return only the translated text.",
] as const;

export function createTranslationUserMessage(input: AiTranslateInput): string {
  return input.text;
}

export function createTranslationSystemPrompt(
  input: AiTranslateInput,
  defaultPrompt: string,
): string {
  const basePrompt = input.prompt?.trim() || defaultPrompt;
  const sourceInstruction = input.sourceLang ? `Source language: ${input.sourceLang}.` : "";

  return [
    basePrompt,
    ...DEFAULT_TRANSLATION_RULES,
    `Target language: ${input.targetLang}.`,
    sourceInstruction,
  ]
    .filter(Boolean)
    .join("\n");
}
