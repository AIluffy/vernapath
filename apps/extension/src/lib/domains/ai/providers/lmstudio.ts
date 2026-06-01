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
import { createLogger } from "~/lib/support/shared/logger";

export const DEFAULT_LM_STUDIO_BASE_URL = "http://localhost:1234/api/v1";
const DEBUG_TEXT_PREVIEW_LIMIT = 240;
const logger = createLogger("lmstudio-provider");

function normalizeConfiguredValue(value?: string): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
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

function previewText(value: string, maxLength = DEBUG_TEXT_PREVIEW_LIMIT): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength)}...`;
}

function getObjectKeys(value: unknown): string[] {
  return value && typeof value === "object" && !Array.isArray(value) ? Object.keys(value) : [];
}

function summarizeAiSdkResponseBody(body: unknown): unknown {
  if (!body || typeof body !== "object") {
    return typeof body;
  }

  const payload = body as {
    id?: unknown;
    model?: unknown;
    object?: unknown;
    choices?: Array<{
      finish_reason?: unknown;
      index?: unknown;
      message?: {
        role?: unknown;
        content?: unknown;
      };
    }>;
    usage?: unknown;
    error?: unknown;
  };

  return {
    keys: Object.keys(payload),
    id: typeof payload.id === "string" ? payload.id : undefined,
    object: typeof payload.object === "string" ? payload.object : undefined,
    model: typeof payload.model === "string" ? payload.model : undefined,
    choices: Array.isArray(payload.choices)
      ? payload.choices.map((choice) => {
          const content = typeof choice.message?.content === "string" ? choice.message.content : "";
          return {
            index: choice.index,
            finishReason: choice.finish_reason,
            messageRole: choice.message?.role,
            contentLength: content.length,
            contentPreview: content ? previewText(content) : undefined,
          };
        })
      : undefined,
    usage: payload.usage,
    error: payload.error,
  };
}

function summarizeGenerationError(error: unknown): Record<string, unknown> {
  if (!(error instanceof Error)) {
    return {
      message: String(error),
    };
  }

  const extra = error as Error & {
    statusCode?: unknown;
    status?: unknown;
    responseBody?: unknown;
    cause?: unknown;
  };

  return {
    name: error.name,
    message: error.message,
    statusCode: extra.statusCode ?? extra.status,
    responseBody: summarizeAiSdkResponseBody(extra.responseBody),
    cause: extra.cause instanceof Error ? extra.cause.message : extra.cause,
  };
}

async function resolveLmStudioConfig(
  overrides: AiProviderExecutionContext = {},
): Promise<{ apiBaseUrl: string; baseUrl: string; modelId?: string }> {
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

function createLmStudioModel(baseUrl: string, modelId: string, headers?: Record<string, string>) {
  const provider = createOpenAICompatible({
    name: "lmstudio",
    baseURL: baseUrl,
    headers,
  });

  return provider(modelId);
}

async function generateViaLmStudio(input: AiGenerateInput, modelId: string, baseUrl: string) {
  const requestedModel = input.model ?? modelId;
  const messages = createLmStudioMessages(input);
  const system = createSystemPrompt(input);
  logger.info("LM Studio AI request sending", {
    endpoint: baseUrl,
    model: requestedModel,
    hasSystem: Boolean(system),
    messageCount: messages.length,
    promptLength: input.prompt?.length ?? 0,
    messageTextLength: messages.reduce((length, message) => length + message.content.length, 0),
    headerNames: Object.keys(input.headers ?? {}),
    generation: {
      temperature: input.generation?.temperature,
      topP: input.generation?.topP,
      maxTokens: input.generation?.maxTokens,
      stopCount: input.generation?.stop?.length ?? 0,
    },
    ignoredContextWindow: input.contextWindow,
  });

  try {
    const result = await generateText({
      model: createLmStudioModel(baseUrl, requestedModel, input.headers),
      system,
      messages,
      temperature: input.generation?.temperature,
      topP: input.generation?.topP,
      maxOutputTokens: input.generation?.maxTokens,
      stopSequences: input.generation?.stop,
    });
    const text = result.text.trim();

    logger.info("LM Studio AI response received", {
      requestedModel,
      responseModel: result.response.modelId ?? requestedModel,
      responseId: result.response.id,
      finishReason: result.finishReason,
      rawFinishReason: result.rawFinishReason,
      textLength: text.length,
      textPreview: text ? previewText(text) : "",
      usage: result.usage,
      totalUsage: result.totalUsage,
      warningCount: result.warnings?.length ?? 0,
      warnings: result.warnings,
      contentPartTypes: Array.isArray(result.content)
        ? result.content.map((part) => part.type)
        : [],
      responseHeaderNames: Object.keys(result.response.headers ?? {}),
      responseBody: summarizeAiSdkResponseBody(result.response.body),
      requestBodyKeys: getObjectKeys(result.request.body),
    });

    if (!text) {
      logger.warn("LM Studio AI response was empty", {
        requestedModel,
        finishReason: result.finishReason,
        rawFinishReason: result.rawFinishReason,
        responseBody: summarizeAiSdkResponseBody(result.response.body),
      });
    }

    return {
      text,
      model: result.response.modelId ?? requestedModel,
      raw: result.response,
    };
  } catch (error: unknown) {
    logger.error("LM Studio AI request failed", {
      endpoint: baseUrl,
      model: requestedModel,
      ...summarizeGenerationError(error),
    });
    throw error;
  }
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
    const { apiBaseUrl, baseUrl, modelId } = await resolveLmStudioConfig(input);
    if (!modelId) {
      throw new Error(
        `LM Studio requires a configured model before it can execute at ${apiBaseUrl}.`,
      );
    }

    await this.ensureReady?.({
      baseUrl: apiBaseUrl,
      model: modelId,
      transport: input.transport,
      currentHost: input.currentHost,
    });

    logger.info("LM Studio generate starting", {
      statusEndpoint: apiBaseUrl,
      generationEndpoint: baseUrl,
      model: modelId,
      requestedModel: input.model,
      hasHeaders: Object.keys(input.headers ?? {}).length > 0,
    });

    const result = await generateViaLmStudio(input, modelId, baseUrl);
    if (!result.text) {
      throw new Error("LM Studio request failed to return content.");
    }

    logger.info("LM Studio generate completed", {
      model: result.model,
      textLength: result.text.length,
      textPreview: previewText(result.text),
    });

    return {
      text: result.text,
      providerId: "lmstudio",
      model: result.model,
      raw: result.raw,
    };
  },
  async translate(input: AiTranslateInput): Promise<AiTranslateResult> {
    logger.info("LM Studio translate starting", {
      sourceLang: input.sourceLang,
      targetLang: input.targetLang,
      textLength: input.text.length,
      model: input.model,
      baseUrl: input.baseUrl,
    });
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
