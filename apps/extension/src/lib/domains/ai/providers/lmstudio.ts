import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";
import { normalizeBaseUrl, readJsonWithTimeout } from "../runtime/healthcheck";
import { setStoredAiProviderState } from "../runtime/model-state";
import {
  getLmStudioApiBaseUrl,
  getLmStudioModelListUrl,
  getLmStudioOpenAiCompatibleBaseUrl,
} from "./lmstudio-models";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiProviderExecutionContext,
  AiProviderState,
  AiTranslateInput,
  AiTranslateResult,
} from "~/lib/domains/ai/types";

export const DEFAULT_LM_STUDIO_BASE_URL = "http://localhost:1234/api/v1";
const MIN_LM_STUDIO_CONTEXT_WINDOW = 512;

function normalizeConfiguredValue(value?: string): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
}

function normalizeLmStudioContextWindow(value: unknown): number | undefined {
  const parsedValue =
    typeof value === "string" && value.trim()
      ? Number(value)
      : typeof value === "number"
        ? value
        : NaN;

  if (!Number.isFinite(parsedValue)) {
    return undefined;
  }

  const contextWindow = Math.floor(parsedValue);
  return contextWindow >= MIN_LM_STUDIO_CONTEXT_WINDOW ? contextWindow : undefined;
}

async function getLmStudioProviderSettings() {
  const { getProviderSettingsEntry, getTranslationSettings } =
    await import("~/lib/domains/translation/settings-store");
  return getProviderSettingsEntry(await getTranslationSettings(), "lmstudio");
}

function createLmStudioMessages(input: AiGenerateInput) {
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

function createNativeSystemPrompt(input: AiGenerateInput): string | undefined {
  const messageSystemPrompts =
    input.messages
      ?.filter((message) => message.role === "system")
      .map((message) => message.content) ?? [];

  return (
    [createSystemPrompt(input), ...messageSystemPrompts].filter(Boolean).join("\n\n") || undefined
  );
}

function createNativeInput(input: AiGenerateInput): string {
  return createLmStudioMessages(input)
    .filter((message) => message.role !== "system")
    .map((message) =>
      message.role === "assistant" ? `Assistant: ${message.content}` : message.content,
    )
    .filter(Boolean)
    .join("\n\n");
}

interface LmStudioNativeOutputItem {
  type?: string;
  content?: unknown;
}

interface LmStudioNativeChatResponse {
  model?: string;
  model_instance_id?: string;
  output?: Array<LmStudioNativeOutputItem | string>;
  output_text?: string;
  text?: string;
  message?: {
    content?: string;
  };
  choices?: Array<{
    text?: string;
    message?: {
      content?: string;
    };
  }>;
}

function extractLmStudioNativeText(payload: LmStudioNativeChatResponse): string {
  if (Array.isArray(payload.output)) {
    return payload.output
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }

        if (item.type === "message" && typeof item.content === "string") {
          return item.content;
        }

        return "";
      })
      .join("")
      .trim();
  }

  return (
    payload.output_text ??
    payload.text ??
    payload.message?.content ??
    payload.choices?.[0]?.message?.content ??
    payload.choices?.[0]?.text ??
    ""
  ).trim();
}

async function resolveLmStudioConfig(
  overrides: AiProviderExecutionContext = {},
): Promise<{ apiBaseUrl: string; baseUrl: string; modelId?: string; contextWindow?: number }> {
  const providerSettings = await getLmStudioProviderSettings();
  const configuredBaseUrl = normalizeBaseUrl(
    normalizeConfiguredValue(overrides.baseUrl) ??
      normalizeConfiguredValue(providerSettings.baseUrl),
    DEFAULT_LM_STUDIO_BASE_URL,
  );

  return {
    apiBaseUrl: getLmStudioApiBaseUrl(configuredBaseUrl),
    baseUrl: getLmStudioOpenAiCompatibleBaseUrl(configuredBaseUrl),
    modelId:
      normalizeConfiguredValue(overrides.model) ?? normalizeConfiguredValue(providerSettings.model),
    contextWindow: normalizeLmStudioContextWindow(
      overrides.contextWindow ?? providerSettings.contextWindow,
    ),
  };
}

async function persistLmStudioState(state: AiProviderState): Promise<AiProviderState> {
  await setStoredAiProviderState(state);
  return state;
}

async function createStatus(input: AiProviderExecutionContext = {}): Promise<AiProviderState> {
  const { apiBaseUrl, baseUrl, modelId } = await resolveLmStudioConfig(input);
  if (!modelId) {
    return persistLmStudioState({
      id: "lmstudio",
      status: "unavailable",
      available: false,
      message: `LM Studio requires a configured model before it can execute at ${apiBaseUrl}.`,
      updatedAt: Date.now(),
    });
  }

  const available = Boolean(
    await readJsonWithTimeout(getLmStudioModelListUrl(baseUrl), { method: "GET" }, undefined, {
      reportErrors: false,
    }),
  );

  return persistLmStudioState({
    id: "lmstudio",
    status: available ? "ready" : "offline",
    available,
    message: available
      ? `LM Studio is ready to use ${modelId} via ${apiBaseUrl}.`
      : `No reachable LM Studio server detected at ${apiBaseUrl}.`,
    modelId,
    updatedAt: Date.now(),
  });
}

function createLmStudioModel(baseUrl: string, modelId: string) {
  const provider = createOpenAICompatible({
    name: "lmstudio",
    baseURL: baseUrl,
  });

  return provider.chatModel(modelId);
}

async function generateViaLmStudio(input: AiGenerateInput, modelId: string, baseUrl: string) {
  const requestedModel = input.model ?? modelId;
  const result = await generateText({
    model: createLmStudioModel(baseUrl, requestedModel),
    system: createSystemPrompt(input),
    messages: createLmStudioMessages(input),
    temperature: input.generation?.temperature,
    topP: input.generation?.topP,
    maxOutputTokens: input.generation?.maxTokens,
    stopSequences: input.generation?.stop,
  });

  return {
    text: result.text.trim(),
    model: result.response.modelId ?? requestedModel,
    raw: result.response,
  };
}

async function generateViaLmStudioNative(
  input: AiGenerateInput,
  modelId: string,
  apiBaseUrl: string,
  contextWindow: number,
) {
  const requestedModel = input.model ?? modelId;
  const payload = {
    model: requestedModel,
    input: createNativeInput(input),
    system_prompt: createNativeSystemPrompt(input),
    temperature: input.generation?.temperature,
    top_p: input.generation?.topP,
    max_output_tokens: input.generation?.maxTokens,
    context_length: contextWindow,
    stream: false,
    store: false,
  };
  const response = await readJsonWithTimeout<LmStudioNativeChatResponse>(
    `${apiBaseUrl}/chat`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...input.headers,
      },
      body: JSON.stringify(payload),
    },
    input.timeoutMs === false ? undefined : input.timeoutMs,
  );

  return {
    text: response ? extractLmStudioNativeText(response) : "",
    model: response?.model ?? response?.model_instance_id ?? requestedModel,
    raw: response,
  };
}

export const lmStudioAiProvider: AiProvider = {
  id: "lmstudio",
  async isAvailable() {
    const status = await createStatus();
    return status.available;
  },
  async getStatus(input) {
    return createStatus(input);
  },
  async ensureReady(input) {
    const status = await createStatus(input);
    if (!status.available) {
      throw new Error(status.message ?? "LM Studio is not ready.");
    }
  },
  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const { apiBaseUrl, baseUrl, modelId, contextWindow } = await resolveLmStudioConfig(input);
    if (!modelId) {
      throw new Error(
        `LM Studio requires a configured model before it can execute at ${apiBaseUrl}.`,
      );
    }

    await this.ensureReady?.({
      baseUrl: apiBaseUrl,
      model: modelId,
      contextWindow,
      transport: input.transport,
      currentHost: input.currentHost,
    });

    const requestContextWindow = normalizeLmStudioContextWindow(
      input.contextWindow ?? contextWindow,
    );
    const result = requestContextWindow
      ? await generateViaLmStudioNative(input, modelId, apiBaseUrl, requestContextWindow)
      : await generateViaLmStudio(input, modelId, baseUrl);
    if (!result.text) {
      throw new Error("LM Studio request failed to return content.");
    }

    return {
      text: result.text,
      providerId: "lmstudio",
      model: result.model,
      raw: result.raw,
    };
  },
  async translate(input: AiTranslateInput): Promise<AiTranslateResult> {
    const result = await this.generate({
      system: "You translate text. Return only the translated text.",
      prompt: [
        `Target language: ${input.targetLang}`,
        input.sourceLang ? `Source language: ${input.sourceLang}` : undefined,
        input.text,
      ]
        .filter(Boolean)
        .join("\n"),
      model: input.model,
      baseUrl: input.baseUrl,
      headers: input.headers,
      transport: input.transport,
      currentHost: input.currentHost,
      timeoutMs: input.timeoutMs,
      contextWindow: input.contextWindow,
    });

    return {
      text: result.text,
      providerId: "lmstudio",
      model: result.model,
    };
  },
};
