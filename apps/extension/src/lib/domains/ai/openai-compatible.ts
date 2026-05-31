import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";
import {
  generateWithOpenAiOAuthProvider,
  translateWithOpenAiOAuthProvider,
} from "~/lib/domains/ai/openai-codex-responses";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiTranslateInput,
  AiTranslateResult,
  ResolvedAiExecutionConfig,
} from "~/lib/domains/ai/types";

function createMessages(input: AiGenerateInput) {
  return [
    ...(input.messages ?? []),
    ...(input.prompt ? [{ role: "user" as const, content: input.prompt }] : []),
  ];
}

function createSystemPrompt(input: AiGenerateInput): string | undefined {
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

export async function generateWithOpenAiCompatibleProvider(
  config: ResolvedAiExecutionConfig,
  input: AiGenerateInput,
): Promise<AiGenerateResult> {
  if (config.auth?.type === "openai-oauth") {
    return generateWithOpenAiOAuthProvider(config, input);
  }

  if (!config.baseUrl) {
    throw new Error(`${config.providerLabel} requires a configured base URL.`);
  }

  const provider = createOpenAICompatible({
    name: config.providerId,
    baseURL: config.baseUrl,
    apiKey: config.headers?.Authorization?.startsWith("Bearer ")
      ? config.headers.Authorization.slice("Bearer ".length)
      : undefined,
    headers: config.headers?.Authorization
      ? Object.fromEntries(
          Object.entries(config.headers).filter(([key]) => key !== "Authorization"),
        )
      : config.headers,
  });
  const requestedModel = input.model ?? config.modelId;
  const result = await generateText({
    model: provider.chatModel(requestedModel),
    system: createSystemPrompt(input),
    messages: createMessages(input),
    temperature: input.generation?.temperature ?? config.generation?.temperature,
    topP: input.generation?.topP ?? config.generation?.topP,
    maxOutputTokens: input.generation?.maxTokens ?? config.generation?.maxTokens,
    stopSequences: input.generation?.stop,
  });

  return {
    text: result.text.trim(),
    providerId: config.providerId,
    model: result.response.modelId ?? requestedModel,
    raw: result.response,
  };
}

export async function translateWithOpenAiCompatibleProvider(
  config: ResolvedAiExecutionConfig,
  input: AiTranslateInput,
): Promise<AiTranslateResult> {
  if (config.auth?.type === "openai-oauth") {
    return translateWithOpenAiOAuthProvider(config, input);
  }

  const result = await generateWithOpenAiCompatibleProvider(config, {
    system: "You translate text. Return only the translated text.",
    prompt: [
      `Target language: ${input.targetLang}`,
      input.sourceLang ? `Source language: ${input.sourceLang}` : undefined,
      input.text,
    ]
      .filter(Boolean)
      .join("\n"),
    generation: {
      kind: "translation",
      temperature: config.generation?.temperature,
      topP: config.generation?.topP,
      maxTokens: config.generation?.maxTokens,
    },
  });

  return {
    text: result.text,
    providerId: config.providerId,
    model: result.model,
  };
}
