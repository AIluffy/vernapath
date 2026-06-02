import {
  browserAI,
  doesBrowserSupportBrowserAI,
  type BrowserAIChatLanguageModel,
} from "@browser-ai/core";
import { generateText } from "ai";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiTranslateInput,
  AiTranslateResult,
  StoredWebLlmRuntimeState,
} from "~/lib/domains/ai/types";
import {
  DEFAULT_WEBLLM_TRANSLATION_PROMPT,
  GEMINI_NANO_WEBLLM_MODEL,
} from "~/lib/domains/translation/provider-definitions";

type BrowserAiGeminiNanoAvailability = Awaited<
  ReturnType<BrowserAIChatLanguageModel["availability"]>
>;

function createBrowserAiGeminiNanoModel(): BrowserAIChatLanguageModel {
  return browserAI();
}

function createTranslationPrompt(input: AiTranslateInput): string {
  return [
    `Target language: ${input.targetLang}`,
    input.sourceLang ? `Source language: ${input.sourceLang}` : undefined,
    input.text,
  ]
    .filter(Boolean)
    .join("\n");
}

function createBrowserAiMessages(input: AiGenerateInput) {
  return [
    ...(input.messages ?? []),
    ...(input.prompt ? [{ role: "user" as const, content: input.prompt }] : []),
  ];
}

function createBrowserAiSystemPrompt(input: AiGenerateInput): string | undefined {
  const responseFormat = input.generation?.responseFormat;
  const jsonInstruction =
    responseFormat?.type === "json_object" || input.structured
      ? [
          "Return a valid JSON object only.",
          responseFormat?.type === "json_object" && responseFormat.schemaName
            ? `Schema name: ${responseFormat.schemaName}.`
            : undefined,
        ]
          .filter(Boolean)
          .join(" ")
      : undefined;

  return [input.system, jsonInstruction].filter(Boolean).join("\n\n") || undefined;
}

function getBrowserAiAvailabilityMessage(
  availability: BrowserAiGeminiNanoAvailability | string,
): string | undefined {
  if (availability === "available-after-download" || availability === "downloadable") {
    return "Chrome embedded Gemini Nano is available and may be downloaded on first use.";
  }

  if (availability === "downloading") {
    return "Chrome embedded Gemini Nano is downloading and will be used when Chrome finishes preparing it.";
  }

  if (availability === "unavailable") {
    return "Chrome embedded Gemini Nano will be invoked through browserAI(); Browser AI preflight reported unavailable.";
  }

  if (availability !== "available") {
    return `Chrome embedded Gemini Nano reported availability state: ${availability}.`;
  }

  return undefined;
}

export async function getBrowserAiGeminiNanoRuntimeState(
  model = GEMINI_NANO_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  if (!doesBrowserSupportBrowserAI()) {
    return {
      state: "unsupported",
      model,
      supported: false,
      host: "offscreen",
      transport: "external",
      lastError: "Chrome embedded Gemini Nano is not exposed in this browser context.",
      updatedAt: new Date().toISOString(),
    };
  }

  const browserAiModel = createBrowserAiGeminiNanoModel();
  let availability: BrowserAiGeminiNanoAvailability | string = "available";
  try {
    availability = await browserAiModel.availability();
  } catch (error) {
    availability = error instanceof Error ? error.message : "availability-check-failed";
  }
  const availabilityMessage = getBrowserAiAvailabilityMessage(availability);

  return {
    state: "ready",
    model,
    supported: true,
    host: "offscreen",
    transport: "external",
    progressLabel: availabilityMessage,
    updatedAt: new Date().toISOString(),
  };
}

export async function generateWithBrowserAiGeminiNano(
  input: AiGenerateInput,
): Promise<AiGenerateResult> {
  const result = await generateText({
    model: createBrowserAiGeminiNanoModel(),
    system: createBrowserAiSystemPrompt(input),
    messages: createBrowserAiMessages(input),
    temperature: input.generation?.temperature,
    topP: input.generation?.topP,
    maxOutputTokens: input.generation?.maxTokens,
    stopSequences: input.generation?.stop,
  });

  return {
    text: result.text.trim(),
    providerId: "webllm",
    model: GEMINI_NANO_WEBLLM_MODEL,
    raw: result.response,
  };
}

export async function translateWithBrowserAiGeminiNano(
  input: AiTranslateInput,
): Promise<AiTranslateResult> {
  const result = await generateWithBrowserAiGeminiNano({
    system: input.prompt ?? DEFAULT_WEBLLM_TRANSLATION_PROMPT,
    prompt: createTranslationPrompt(input),
    generation: {
      kind: "translation",
    },
  });

  if (!result.text) {
    throw new Error("Gemini Nano returned an empty translation result.");
  }

  return {
    text: result.text,
    providerId: "webllm",
    model: GEMINI_NANO_WEBLLM_MODEL,
  };
}
