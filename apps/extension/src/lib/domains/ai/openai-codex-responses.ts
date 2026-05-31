import type {
  AiGenerateInput,
  AiGenerateResult,
  AiMessage,
  AiTranslateInput,
  AiTranslateResult,
  ResolvedAiExecutionConfig,
} from "~/lib/domains/ai/types";
import {
  extractOpenAiAccountId,
  getFreshOpenAiOAuthCredential,
  OPENAI_CODEX_ACCOUNT_ID_CLAIM,
  OPENAI_CODEX_BASE_URL,
  OPENAI_CODEX_ORIGINATOR,
  OPENAI_CODEX_RESPONSES_PATH,
} from "~/lib/domains/ai/openai-oauth";

type ResponseInputMessage = {
  role: "user" | "assistant";
  content: string;
};

interface OpenAiCodexResponsePayload {
  output_text?: unknown;
  response?: OpenAiCodexResponsePayload;
  output?: Array<{
    content?: Array<{
      text?: unknown;
      type?: string;
    }>;
  }>;
  choices?: Array<{
    message?: {
      content?: unknown;
    };
  }>;
}

function createMessages(input: AiGenerateInput): AiMessage[] {
  return [
    ...(input.messages ?? []),
    ...(input.prompt ? [{ role: "user" as const, content: input.prompt }] : []),
  ];
}

function createInstructions(input: AiGenerateInput): string | undefined {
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
  const systemMessages = createMessages(input)
    .filter((message) => message.role === "system")
    .map((message) => message.content);

  return (
    [input.system, ...systemMessages, jsonInstruction].filter(Boolean).join("\n\n") || undefined
  );
}

function createResponseInput(input: AiGenerateInput): ResponseInputMessage[] | string {
  const messages = createMessages(input)
    .filter((message) => message.role !== "system")
    .map(
      (message): ResponseInputMessage => ({
        role: message.role === "assistant" ? "assistant" : "user",
        content: message.content,
      }),
    );

  if (messages.length === 1 && messages[0]?.role === "user") {
    return messages[0].content;
  }

  return messages;
}

function createCodexRequestBody(
  config: ResolvedAiExecutionConfig,
  input: AiGenerateInput,
): Record<string, unknown> {
  return {
    model: input.model ?? config.modelId,
    input: createResponseInput(input),
    instructions: createInstructions(input),
    temperature: input.generation?.temperature ?? config.generation?.temperature,
    top_p: input.generation?.topP ?? config.generation?.topP,
    max_output_tokens: input.generation?.maxTokens ?? config.generation?.maxTokens,
    stream: true,
    store: false,
    include: ["reasoning.encrypted_content"],
  };
}

function extractTextFromPayload(payload: OpenAiCodexResponsePayload | undefined): string {
  if (!payload) {
    return "";
  }

  if (typeof payload.output_text === "string") {
    return payload.output_text;
  }

  if (payload.response) {
    const responseText = extractTextFromPayload(payload.response);
    if (responseText) {
      return responseText;
    }
  }

  const outputText = payload.output
    ?.flatMap((item) => item.content ?? [])
    .map((content) => (typeof content.text === "string" ? content.text : ""))
    .join("");
  if (outputText) {
    return outputText;
  }

  const choiceContent = payload.choices?.[0]?.message?.content;
  return typeof choiceContent === "string" ? choiceContent : "";
}

function parseSseData(text: string): { text: string; raw: unknown[] } {
  const raw: unknown[] = [];
  let deltaText = "";
  let completedText = "";

  for (const eventBlock of text.split(/\n\n+/)) {
    const dataLines = eventBlock
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice("data:".length).trim())
      .filter((line) => line && line !== "[DONE]");

    for (const dataLine of dataLines) {
      try {
        const payload = JSON.parse(dataLine) as OpenAiCodexResponsePayload & {
          type?: string;
          delta?: unknown;
        };
        raw.push(payload);

        if (payload.type === "response.output_text.delta" && typeof payload.delta === "string") {
          deltaText += payload.delta;
        }

        const textFromPayload = extractTextFromPayload(payload);
        if (textFromPayload) {
          completedText = textFromPayload;
        }
      } catch {
        // Ignore malformed SSE keepalive chunks.
      }
    }
  }

  return {
    text: completedText || deltaText,
    raw,
  };
}

async function parseCodexResponse(response: Response): Promise<{ text: string; raw: unknown }> {
  const bodyText = await response.text();
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("text/event-stream") || bodyText.includes("data:")) {
    return parseSseData(bodyText);
  }

  const payload = JSON.parse(bodyText) as OpenAiCodexResponsePayload;
  return {
    text: extractTextFromPayload(payload),
    raw: payload,
  };
}

function createCodexHeaders(
  config: ResolvedAiExecutionConfig,
  accessToken: string,
  accountId: string,
): Headers {
  const headers = new Headers(config.headers);
  headers.delete("x-api-key");
  headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set("chatgpt-account-id", accountId);
  headers.set("OpenAI-Beta", "responses=experimental");
  headers.set("originator", OPENAI_CODEX_ORIGINATOR);
  headers.set("accept", "text/event-stream");
  headers.set("content-type", "application/json");
  return headers;
}

function getAccountIdFromAuth(config: ResolvedAiExecutionConfig, accessToken: string): string {
  const accountId = config.auth?.accountId ?? extractOpenAiAccountId(accessToken);
  if (!accountId) {
    throw new Error(
      `OpenAI OAuth credential is missing ${OPENAI_CODEX_ACCOUNT_ID_CLAIM}. Reconnect OpenAI OAuth.`,
    );
  }

  return accountId;
}

export async function generateWithOpenAiOAuthProvider(
  config: ResolvedAiExecutionConfig,
  input: AiGenerateInput,
): Promise<AiGenerateResult> {
  if (!config.auth || config.auth.type !== "openai-oauth") {
    throw new Error("OpenAI OAuth execution requires an OAuth credential.");
  }

  const oauth = await getFreshOpenAiOAuthCredential({
    provider: "openai",
    accessToken: config.auth.accessToken,
    refreshToken: config.auth.refreshToken,
    expiresAt: config.auth.expiresAt,
    accountId: config.auth.accountId,
    tokenType: "Bearer",
  });
  const accountId = getAccountIdFromAuth(config, oauth.accessToken);
  const requestedModel = input.model ?? config.modelId;
  const response = await fetch(`${OPENAI_CODEX_BASE_URL}${OPENAI_CODEX_RESPONSES_PATH}`, {
    method: "POST",
    headers: createCodexHeaders(config, oauth.accessToken, accountId),
    body: JSON.stringify(createCodexRequestBody(config, input)),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `OpenAI OAuth request failed with status ${response.status}${detail ? `: ${detail}` : "."}`,
    );
  }

  const parsed = await parseCodexResponse(response);
  return {
    text: parsed.text.trim(),
    providerId: config.providerId,
    model: requestedModel,
    raw: parsed.raw,
  };
}

export async function translateWithOpenAiOAuthProvider(
  config: ResolvedAiExecutionConfig,
  input: AiTranslateInput,
): Promise<AiTranslateResult> {
  const result = await generateWithOpenAiOAuthProvider(config, {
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
    providerId: result.providerId,
    model: result.model,
  };
}
