import {
  normalizeBaseUrl,
  probeHttpEndpoint,
  readJsonWithTimeout,
} from "~/lib/ai/runtime/healthcheck";
import { setStoredAiProviderState } from "~/lib/ai/runtime/model-state";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiProviderState,
  AiTranslateInput,
  AiTranslateResult,
} from "~/lib/ai/types";
import { getSettings } from "~/lib/storage/settings";

const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_TIMEOUT_MS = 1_500;
const DEFAULT_OLLAMA_MODEL = "llama3.2:3b";

interface OllamaModelListResponse {
  models?: Array<{ name?: string; id?: string; model?: string }>;
}

interface OllamaGenerateResponse {
  response?: string;
}

interface OllamaChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

interface ResolvedOllamaEndpoint {
  available: boolean;
  baseUrl: string;
  path?: "/api/tags" | "/v1/models" | "/models";
}

function serializeMessages(input: AiGenerateInput): string {
  return [
    input.system,
    ...(input.messages?.map((message) => `${message.role.toUpperCase()}: ${message.content}`) ??
      []),
    input.prompt,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function getGenerationOptions(input: AiGenerateInput) {
  const generation = input.generation;
  const wantsJsonObject =
    generation?.responseFormat?.type === "json_object" || Boolean(input.structured);

  return {
    temperature: generation?.temperature,
    max_tokens: generation?.maxTokens,
    stop: generation?.stop,
    response_format: wantsJsonObject ? { type: "json_object" } : undefined,
  };
}

async function resolveEndpoint(baseUrl: string): Promise<ResolvedOllamaEndpoint> {
  for (const path of ["/api/tags", "/v1/models", "/models"] as const) {
    if (await probeHttpEndpoint(baseUrl, path, DEFAULT_TIMEOUT_MS)) {
      return {
        available: true,
        baseUrl,
        path,
      };
    }
  }

  return {
    available: false,
    baseUrl,
  };
}

async function getFirstModelId(baseUrl: string): Promise<string | undefined> {
  const tagsPayload = await readJsonWithTimeout<OllamaModelListResponse>(
    `${baseUrl}/api/tags`,
    { method: "GET" },
    DEFAULT_TIMEOUT_MS,
  );
  const tagModel =
    tagsPayload?.models?.[0]?.name ??
    tagsPayload?.models?.[0]?.model ??
    tagsPayload?.models?.[0]?.id;
  if (tagModel) {
    return tagModel;
  }

  const modelsPayload = await readJsonWithTimeout<OllamaModelListResponse>(
    `${baseUrl}/v1/models`,
    { method: "GET" },
    DEFAULT_TIMEOUT_MS,
  );
  return (
    modelsPayload?.models?.[0]?.name ??
    modelsPayload?.models?.[0]?.id ??
    modelsPayload?.models?.[0]?.model
  );
}

async function getResolvedConfig(): Promise<{ baseUrl: string; modelId: string }> {
  const settings = await getSettings();
  return {
    baseUrl: normalizeBaseUrl(settings.ollamaBaseUrl, DEFAULT_OLLAMA_BASE_URL),
    modelId: DEFAULT_OLLAMA_MODEL,
  };
}

async function createStatus(): Promise<AiProviderState> {
  const { baseUrl } = await getResolvedConfig();
  const endpoint = await resolveEndpoint(baseUrl);
  const modelId = endpoint.available ? await getFirstModelId(baseUrl) : undefined;

  const state: AiProviderState = {
    id: "ollama",
    status: endpoint.available ? "ready" : "offline",
    available: endpoint.available,
    message: endpoint.available
      ? `Detected local Ollama service at ${baseUrl}${modelId ? ` with model ${modelId}` : ""}.`
      : `No reachable Ollama service detected at ${baseUrl}.`,
    modelId,
    updatedAt: Date.now(),
  };

  await setStoredAiProviderState(state);
  return state;
}

async function generateViaApi(input: AiGenerateInput, modelId: string, baseUrl: string) {
  const generation = getGenerationOptions(input);
  const response = await readJsonWithTimeout<OllamaGenerateResponse>(
    `${baseUrl}/api/generate`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: input.model ?? modelId,
        stream: Boolean(input.stream),
        prompt: serializeMessages(input),
        options: {
          temperature: generation.temperature,
          num_predict: generation.max_tokens,
          stop: generation.stop,
        },
        format: generation.response_format?.type,
      }),
    },
    DEFAULT_TIMEOUT_MS * 2,
  );

  return response?.response?.trim() ?? null;
}

async function generateViaOpenAiCompat(input: AiGenerateInput, modelId: string, baseUrl: string) {
  const generation = getGenerationOptions(input);
  const response = await readJsonWithTimeout<OllamaChatResponse>(
    `${baseUrl}/v1/chat/completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: input.model ?? modelId,
        stream: Boolean(input.stream),
        temperature: generation.temperature,
        max_tokens: generation.max_tokens,
        stop: generation.stop,
        response_format: generation.response_format,
        messages: [
          ...(input.system ? [{ role: "system", content: input.system }] : []),
          ...(input.messages ?? []),
          ...(input.prompt ? [{ role: "user", content: input.prompt }] : []),
        ],
      }),
    },
    DEFAULT_TIMEOUT_MS * 2,
  );

  return response?.choices?.[0]?.message?.content?.trim() ?? null;
}

export const ollamaAiProvider: AiProvider = {
  id: "ollama",
  async isAvailable() {
    const status = await createStatus();
    return status.available;
  },
  async getStatus() {
    return createStatus();
  },
  async ensureReady() {
    const status = await createStatus();
    if (!status.available) {
      throw new Error(status.message ?? "Ollama is not ready.");
    }
  },
  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const { baseUrl, modelId } = await getResolvedConfig();
    await this.ensureReady?.();

    const text =
      (await generateViaOpenAiCompat(input, modelId, baseUrl)) ??
      (await generateViaApi(input, modelId, baseUrl));

    if (!text) {
      throw new Error("Ollama request failed to return content.");
    }

    return {
      text,
      providerId: "ollama",
      model: input.model ?? modelId,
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
    });

    return {
      text: result.text,
      providerId: "ollama",
      model: result.model,
    };
  },
};
