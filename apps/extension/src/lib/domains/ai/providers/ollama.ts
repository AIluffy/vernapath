import { generateText } from "ai";
import { createOllama } from "ollama-ai-provider-v2";
import {
  fetchWithTimeout,
  normalizeBaseUrl,
  readJsonWithTimeout,
} from "~/lib/domains/ai/runtime/healthcheck";
import { DEFAULT_AI_REQUEST_TIMEOUT_MS } from "~/lib/domains/ai/runtime/constants";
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
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { createLogger } from "~/lib/support/shared/logger";

export const DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434";
export const DEFAULT_OLLAMA_MODEL = "llama3.2:3b";

const logger = createLogger("ollama-provider");

interface ResolvedOllamaConfig {
  baseUrl: string;
  modelId: string;
}

async function getOllamaTranslationSettings(): Promise<{
  ollamaBaseUrl: string;
  preferredOllamaModel: string;
}> {
  const { getTranslationSettings } = await import("~/lib/domains/translation/settings-store");
  const settings = await getTranslationSettings();
  return {
    ollamaBaseUrl: settings.ollamaBaseUrl,
    preferredOllamaModel: settings.preferredOllamaModel,
  };
}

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
  } catch (error: unknown) {
    reportSuppressedError("ollama-provider", "Failed to resolve extension origin.", error);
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
        DEFAULT_AI_REQUEST_TIMEOUT_MS,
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
    } catch (error: unknown) {
      reportSuppressedError("ollama-provider", "Origin compatibility probe failed.", error, {
        baseUrl,
        origin,
      });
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
    DEFAULT_AI_REQUEST_TIMEOUT_MS,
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
    DEFAULT_AI_REQUEST_TIMEOUT_MS,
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

function describeFetchInput(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input;
  }

  if (input instanceof URL) {
    return input.href;
  }

  if (typeof Request !== "undefined" && input instanceof Request) {
    return input.url;
  }

  return "unknown fetch input";
}

function createOllamaFetch(baseUrl: string): typeof fetch {
  const normalizedBase = normalizeOllamaProviderBaseUrl(baseUrl);

  return async (input, init) => {
    const response = await fetch(input, init);

    if (response.status === 403) {
      logger.error("Ollama returned 403 Forbidden", {
        url: describeFetchInput(input),
      });
      throw new Error(createForbiddenOriginMessage(normalizedBase));
    }

    return response;
  };
}

function createOllamaModel(rootBaseUrl: string, modelId: string) {
  const baseURL = normalizeOllamaProviderBaseUrl(rootBaseUrl);

  logger.info("Creating Ollama model instance", { modelId, baseURL });

  const provider = createOllama({
    baseURL,
    compatibility: "strict",
    fetch: createOllamaFetch(rootBaseUrl),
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

function createTranslationSystemPrompt(input: AiTranslateInput): string {
  const sourceInstruction = input.sourceLang ? ` from ${input.sourceLang}` : "";

  return [
    "You are a translation engine.",
    `Translate the user message${sourceInstruction} into ${input.targetLang}.`,
    "The user message is the only text to translate.",
    "Do not translate, copy, or mention language labels, metadata, instructions, or explanations.",
    "Preserve formatting, numbering, Markdown structure, and line breaks.",
    "Return only the translated text.",
  ].join(" ");
}

async function isChatEndpointBlocked(baseUrl: string): Promise<boolean> {
  try {
    const response = await fetchWithTimeout(
      `${baseUrl}/api/chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stream: false }),
      },
      DEFAULT_AI_REQUEST_TIMEOUT_MS,
    );

    return response.status === 403;
  } catch (error: unknown) {
    reportSuppressedError("ollama-provider", "Forbidden-origin probe failed.", error, { baseUrl });
    return false;
  }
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

  if (!detectedModel) {
    return {
      available: false,
      baseUrl: normalizedBaseUrl,
      models,
      message: `Ollama is reachable at ${normalizedBaseUrl} but no models are available. Pull a model first.`,
    };
  }

  const chatBlocked = await isChatEndpointBlocked(normalizedBaseUrl);
  if (chatBlocked) {
    logger.error("Ollama chat endpoint blocked by origin check", { baseUrl: normalizedBaseUrl });
    return {
      available: false,
      baseUrl: normalizedBaseUrl,
      detectedModel,
      models,
      message: createForbiddenOriginMessage(normalizedBaseUrl),
    };
  }

  return {
    available: true,
    baseUrl: normalizedBaseUrl,
    detectedModel,
    models,
    message: `Detected local Ollama service at ${normalizedBaseUrl} with model ${detectedModel}.`,
  };
}

async function getResolvedConfig(
  overrides: AiProviderExecutionContext = {},
): Promise<ResolvedOllamaConfig> {
  const settings = await getOllamaTranslationSettings();
  const baseUrl = normalizeBaseUrl(
    overrides.baseUrl ?? settings.ollamaBaseUrl,
    DEFAULT_OLLAMA_BASE_URL,
  );
  const configuredModel = overrides.model || settings.preferredOllamaModel || "";
  const modelId = configuredModel || (await getFirstModelId(baseUrl)) || "";
  logger.info("Ollama config resolved", {
    baseUrl,
    modelId: modelId || "(none)",
    source: configuredModel ? "configured" : modelId ? "auto-detected" : "missing",
  });
  return { baseUrl, modelId };
}

async function createStatus(
  input: AiProviderExecutionContext = {},
  resolvedConfig?: ResolvedOllamaConfig,
): Promise<AiProviderState> {
  const { baseUrl, modelId } = resolvedConfig ?? (await getResolvedConfig(input));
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
  logger.info("Ollama status checked", {
    available: state.available,
    status: state.status,
    modelId: state.modelId || "(none)",
    message: state.message,
  });
  return state;
}

async function ensureReadyWithResolvedConfig(
  input: AiProviderExecutionContext = {},
  resolvedConfig?: ResolvedOllamaConfig,
): Promise<void> {
  const status = await createStatus(input, resolvedConfig);
  if (!status.available) {
    throw new Error(status.message ?? "Ollama is not ready.");
  }
}

async function generateViaAiSdk(input: AiGenerateInput, modelId: string, baseUrl: string) {
  const requestedModel = input.model ?? modelId;
  const ollamaModel = createOllamaModel(baseUrl, requestedModel);
  const params = {
    model: requestedModel,
    baseUrl,
    hasSystem: Boolean(createSystemPrompt(input)),
    messageCount: createOllamaMessages(input).length,
    temperature: input.generation?.temperature,
    maxOutputTokens: input.generation?.maxTokens,
  };
  logger.info("Ollama API request sending", params);

  try {
    const result = await generateText({
      model: ollamaModel,
      system: createSystemPrompt(input),
      messages: createOllamaMessages(input),
      temperature: input.generation?.temperature,
      topP: input.generation?.topP,
      maxOutputTokens: input.generation?.maxTokens,
      stopSequences: input.generation?.stop,
    });

    logger.info("Ollama API response received", {
      model: result.response.modelId ?? requestedModel,
      textLength: result.text.trim().length,
    });

    return {
      text: result.text.trim(),
      model: result.response.modelId ?? requestedModel,
      raw: result.response,
    };
  } catch (error: unknown) {
    logger.error("Ollama API request failed", {
      model: requestedModel,
      baseUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    if (
      error instanceof Error &&
      "statusCode" in error &&
      (error as Error & { statusCode: number }).statusCode === 403
    ) {
      throw new Error(createForbiddenOriginMessage(baseUrl));
    }
    throw error;
  }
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
    await ensureReadyWithResolvedConfig(input);
  },
  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const resolvedConfig = await getResolvedConfig(input);
    const { baseUrl, modelId } = resolvedConfig;
    logger.info("Ollama generate starting", { model: modelId, baseUrl });
    await ensureReadyWithResolvedConfig(input, resolvedConfig);

    const result = await generateViaAiSdk(input, modelId, baseUrl);
    if (!result.text) {
      throw new Error("Ollama request failed to return content.");
    }

    logger.info("Ollama generate completed", {
      model: result.model,
      textLength: result.text.length,
    });
    return {
      text: result.text,
      providerId: "ollama",
      model: result.model,
      raw: result.raw,
    };
  },
  async translate(input: AiTranslateInput): Promise<AiTranslateResult> {
    logger.info("Ollama translate starting", {
      targetLang: input.targetLang,
      sourceLang: input.sourceLang,
      textLength: input.text.length,
    });
    const result = await this.generate({
      system: createTranslationSystemPrompt(input),
      prompt: input.text,
      model: input.model,
      baseUrl: input.baseUrl,
      headers: input.headers,
      transport: input.transport,
      currentHost: input.currentHost,
      timeoutMs: input.timeoutMs,
    });

    return {
      text: result.text,
      providerId: "ollama",
      model: result.model,
    };
  },
};
