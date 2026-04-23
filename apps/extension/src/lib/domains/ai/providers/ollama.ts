import { generateText } from "ai";
import { createOllama } from "ollama-ai-provider-v2";
import {
  fetchWithTimeout,
  normalizeBaseUrl,
  readJsonWithTimeout,
} from "~/lib/domains/ai/runtime/healthcheck";
import { setStoredAiProviderState } from "~/lib/domains/ai/runtime/model-state";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiProviderExecutionContext,
  AiProviderState,
  AiTranslateInput,
  AiTranslateResult,
} from "~/lib/domains/ai/types";
import { getSettings } from "~/lib/platform/storage/settings";

export const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_TIMEOUT_MS = 1_500;
export const DEFAULT_OLLAMA_MODEL = "llama3.2:3b";

interface OllamaModelListResponse {
  models?: Array<{ name?: string; id?: string; model?: string }>;
}

interface ResolvedOllamaEndpoint {
  available: boolean;
  baseUrl: string;
  path?: "/api/tags" | "/v1/models" | "/models";
  failureStatus?: number;
}

export interface OllamaEndpointInspection {
  available: boolean;
  baseUrl: string;
  detectedModel?: string;
  models: string[];
  message: string;
}

const OLLAMA_API_PATH_SUFFIX = "/api";

function getExtensionOrigin(): string | null {
  try {
    return browser.runtime.getURL("").replace(/\/+$/, "");
  } catch {
    return null;
  }
}

function createForbiddenOriginMessage(baseUrl: string): string {
  const extensionOrigin = getExtensionOrigin();
  const originDetail = extensionOrigin ? ` for ${extensionOrigin}` : "";

  return [
    `Ollama rejected the extension origin${originDetail} with 403 Forbidden at ${baseUrl}.`,
    "Allow browser extensions in Ollama with OLLAMA_ORIGINS and restart Ollama.",
    "Example: OLLAMA_ORIGINS=chrome-extension://*,moz-extension://*,safari-web-extension://* ollama serve",
  ].join(" ");
}

async function resolveEndpoint(baseUrl: string): Promise<ResolvedOllamaEndpoint> {
  for (const path of ["/api/tags", "/v1/models", "/models"] as const) {
    try {
      const response = await fetchWithTimeout(
        `${baseUrl}${path}`,
        {
          method: "GET",
        },
        DEFAULT_TIMEOUT_MS,
      );

      if (response.ok) {
        return {
          available: true,
          baseUrl,
          path,
        };
      }

      if (response.status === 403) {
        return {
          available: false,
          baseUrl,
          failureStatus: response.status,
        };
      }
    } catch {
      continue;
    }
  }

  return {
    available: false,
    baseUrl,
  };
}

function normalizeModelName(model: { name?: string; id?: string; model?: string }): string | null {
  return model.name ?? model.model ?? model.id ?? null;
}

export async function listOllamaModels(baseUrl: string): Promise<string[]> {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl, DEFAULT_OLLAMA_BASE_URL);
  const models = new Set<string>();

  const tagsPayload = await readJsonWithTimeout<OllamaModelListResponse>(
    `${normalizedBaseUrl}/api/tags`,
    { method: "GET" },
    DEFAULT_TIMEOUT_MS,
  );

  for (const model of tagsPayload?.models ?? []) {
    const name = normalizeModelName(model);
    if (name) {
      models.add(name);
    }
  }

  const modelsPayload = await readJsonWithTimeout<OllamaModelListResponse>(
    `${normalizedBaseUrl}/v1/models`,
    { method: "GET" },
    DEFAULT_TIMEOUT_MS,
  );

  for (const model of modelsPayload?.models ?? []) {
    const name = normalizeModelName(model);
    if (name) {
      models.add(name);
    }
  }

  return [...models];
}

async function getFirstModelId(baseUrl: string): Promise<string | undefined> {
  return (await listOllamaModels(baseUrl))[0];
}

function normalizeOllamaProviderBaseUrl(baseUrl: string): string {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl, DEFAULT_OLLAMA_BASE_URL).replace(/\/+$/, "");
  return normalizedBaseUrl.endsWith(OLLAMA_API_PATH_SUFFIX)
    ? normalizedBaseUrl
    : `${normalizedBaseUrl}${OLLAMA_API_PATH_SUFFIX}`;
}

function createOllamaModel(rootBaseUrl: string, modelId: string) {
  const provider = createOllama({
    baseURL: normalizeOllamaProviderBaseUrl(rootBaseUrl),
    compatibility: "strict",
  });

  return provider.chat(modelId);
}

function createOllamaMessages(input: AiGenerateInput) {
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

export async function inspectOllamaEndpoint(baseUrl: string): Promise<OllamaEndpointInspection> {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl, DEFAULT_OLLAMA_BASE_URL);
  const endpoint = await resolveEndpoint(normalizedBaseUrl);

  if (!endpoint.available) {
    return {
      available: false,
      baseUrl: normalizedBaseUrl,
      models: [],
      message:
        endpoint.failureStatus === 403
          ? createForbiddenOriginMessage(normalizedBaseUrl)
          : `No reachable Ollama service detected at ${normalizedBaseUrl}.`,
    };
  }

  const models = await listOllamaModels(normalizedBaseUrl);
  const detectedModel = models[0];

  return {
    available: true,
    baseUrl: normalizedBaseUrl,
    detectedModel,
    models,
    message: detectedModel
      ? `Detected local Ollama service at ${normalizedBaseUrl} with model ${detectedModel}.`
      : `Detected local Ollama service at ${normalizedBaseUrl}, but no models were returned yet.`,
  };
}

async function getResolvedConfig(
  overrides: AiProviderExecutionContext = {},
): Promise<{ baseUrl: string; modelId: string }> {
  const settings = await getSettings();
  return {
    baseUrl: normalizeBaseUrl(overrides.baseUrl ?? settings.ollamaBaseUrl, DEFAULT_OLLAMA_BASE_URL),
    modelId: overrides.model ?? (settings.preferredOllamaModel || DEFAULT_OLLAMA_MODEL),
  };
}

async function createStatus(input: AiProviderExecutionContext = {}): Promise<AiProviderState> {
  const { baseUrl, modelId } = await getResolvedConfig(input);
  const inspection = await inspectOllamaEndpoint(baseUrl);

  const state: AiProviderState = {
    id: "ollama",
    status: inspection.available ? "ready" : "offline",
    available: inspection.available,
    message: inspection.message,
    modelId: inspection.detectedModel ?? modelId,
    updatedAt: Date.now(),
  };

  await setStoredAiProviderState(state);
  return state;
}

async function generateViaAiSdk(input: AiGenerateInput, modelId: string, baseUrl: string) {
  const requestedModel = input.model ?? modelId;
  const result = await generateText({
    model: createOllamaModel(baseUrl, requestedModel),
    system: createSystemPrompt(input),
    messages: createOllamaMessages(input),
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

export const ollamaAiProvider: AiProvider = {
  id: "ollama",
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
      throw new Error(status.message ?? "Ollama is not ready.");
    }
  },
  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const { baseUrl, modelId } = await getResolvedConfig(input);
    await this.ensureReady?.(input);

    const result = await generateViaAiSdk(input, modelId, baseUrl);
    if (!result.text) {
      throw new Error("Ollama request failed to return content.");
    }

    return {
      text: result.text,
      providerId: "ollama",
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
      transport: input.transport,
      currentHost: input.currentHost,
    });

    return {
      text: result.text,
      providerId: "ollama",
      model: result.model,
    };
  },
};
