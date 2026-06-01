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
  contextWindow?: number;
}

async function getOllamaTranslationSettings(): Promise<{
  ollamaBaseUrl: string;
  preferredOllamaModel: string;
  contextWindow?: number;
}> {
  const { getTranslationSettings } = await import("~/lib/domains/translation/settings-store");
  const settings = await getTranslationSettings();
  return {
    ollamaBaseUrl: settings.ollamaBaseUrl,
    preferredOllamaModel: settings.preferredOllamaModel,
    contextWindow: settings.fallbackTranslation?.providerConfigs?.ollama?.contextWindow,
  };
}

interface OllamaModelDetailsResponse {
  family?: string;
  parameter_size?: string;
  quantization_level?: string;
}

interface OllamaModelListItemResponse {
  name?: string;
  id?: string;
  model?: string;
  size?: number;
  size_vram?: number;
  digest?: string;
  modified_at?: string;
  expires_at?: string;
  details?: OllamaModelDetailsResponse;
}

interface OllamaModelListResponse {
  models?: OllamaModelListItemResponse[];
}

interface ResolvedOllamaEndpoint {
  available: boolean;
  baseUrl: string;
  path?: "/api/version";
  failureStatus?: number;
}

export interface OllamaEndpointInspection {
  available: boolean;
  baseUrl: string;
  detectedModel?: string;
  models: string[];
  downloadedModels: OllamaModelMetadata[];
  runningModels: OllamaRunningModelMetadata[];
  message: string;
}

const OLLAMA_API_PATH_SUFFIX = "/api";
export const DEFAULT_OLLAMA_CONTEXT_WINDOW = 8192;
export const MIN_OLLAMA_CONTEXT_WINDOW = 512;

export interface OllamaModelMetadata {
  name: string;
  sizeBytes?: number;
  sizeLabel?: string;
  digest?: string;
  modifiedAt?: string;
  family?: string;
  parameterSize?: string;
  quantizationLevel?: string;
}

export interface OllamaRunningModelMetadata extends OllamaModelMetadata {
  sizeVramBytes?: number;
  sizeVramLabel?: string;
  expiresAt?: string;
}

export function normalizeOllamaRootBaseUrl(baseUrl: string): string {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl, DEFAULT_OLLAMA_BASE_URL).replace(/\/+$/, "");
  return normalizedBaseUrl.endsWith(OLLAMA_API_PATH_SUFFIX)
    ? normalizedBaseUrl.slice(0, -OLLAMA_API_PATH_SUFFIX.length)
    : normalizedBaseUrl;
}

export function toOllamaApiEndpoint(baseUrl: string): string {
  return `${normalizeOllamaRootBaseUrl(baseUrl)}${OLLAMA_API_PATH_SUFFIX}`;
}

export function normalizeOllamaContextWindow(value: unknown): number | undefined {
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
  return contextWindow >= MIN_OLLAMA_CONTEXT_WINDOW ? contextWindow : undefined;
}

function normalizeModelByteSize(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : undefined;
}

function trimFixedNumber(value: string): string {
  return value.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
}

export function formatOllamaModelSize(sizeBytes: number | undefined): string | undefined {
  if (typeof sizeBytes !== "number") {
    return undefined;
  }

  const units = ["B", "KB", "MB", "GB", "TB"] as const;
  let value = sizeBytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  if (unitIndex === 0) {
    return `${sizeBytes} ${units[unitIndex]}`;
  }

  return `${trimFixedNumber(value.toFixed(2))} ${units[unitIndex]}`;
}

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
  const path = "/api/version" as const;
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
  } catch {
    return {
      available: false,
      baseUrl,
    };
  }

  return {
    available: false,
    baseUrl,
  };
}

function normalizeModelName(model: { name?: string; id?: string; model?: string }): string | null {
  return model.name ?? model.model ?? model.id ?? null;
}

function toOllamaModelMetadata(model: OllamaModelListItemResponse): OllamaModelMetadata | null {
  const name = normalizeModelName(model);
  if (!name) {
    return null;
  }

  const sizeBytes = normalizeModelByteSize(model.size);
  return {
    name,
    sizeBytes,
    sizeLabel: formatOllamaModelSize(sizeBytes),
    digest: model.digest,
    modifiedAt: model.modified_at,
    family: model.details?.family,
    parameterSize: model.details?.parameter_size,
    quantizationLevel: model.details?.quantization_level,
  };
}

function toOllamaRunningModelMetadata(
  model: OllamaModelListItemResponse,
): OllamaRunningModelMetadata | null {
  const metadata = toOllamaModelMetadata(model);
  if (!metadata) {
    return null;
  }

  const sizeVramBytes = normalizeModelByteSize(model.size_vram);
  return {
    ...metadata,
    sizeVramBytes,
    sizeVramLabel: formatOllamaModelSize(sizeVramBytes),
    expiresAt: model.expires_at,
  };
}

function dedupeModelMetadata<TModel extends { name: string }>(models: TModel[]): TModel[] {
  const names = new Set<string>();
  const dedupedModels: TModel[] = [];

  for (const model of models) {
    if (names.has(model.name)) {
      continue;
    }

    names.add(model.name);
    dedupedModels.push(model);
  }

  return dedupedModels;
}

async function readOllamaModelList(
  normalizedBaseUrl: string,
  path: "/api/tags" | "/api/ps" | "/v1/models",
): Promise<OllamaModelListItemResponse[]> {
  const payload = await readJsonWithTimeout<OllamaModelListResponse>(
    `${normalizedBaseUrl}${path}`,
    { method: "GET" },
    DEFAULT_AI_REQUEST_TIMEOUT_MS,
    { reportErrors: false },
  );

  return payload?.models ?? [];
}

export async function listOllamaDownloadedModels(baseUrl: string): Promise<OllamaModelMetadata[]> {
  const normalizedBaseUrl = normalizeOllamaRootBaseUrl(baseUrl);
  const models = await readOllamaModelList(normalizedBaseUrl, "/api/tags");
  return dedupeModelMetadata(
    models
      .map((model) => toOllamaModelMetadata(model))
      .filter((model): model is OllamaModelMetadata => Boolean(model)),
  );
}

export async function listOllamaRunningModels(
  baseUrl: string,
): Promise<OllamaRunningModelMetadata[]> {
  const normalizedBaseUrl = normalizeOllamaRootBaseUrl(baseUrl);
  const models = await readOllamaModelList(normalizedBaseUrl, "/api/ps");
  return dedupeModelMetadata(
    models
      .map((model) => toOllamaRunningModelMetadata(model))
      .filter((model): model is OllamaRunningModelMetadata => Boolean(model)),
  );
}

async function listOllamaCompatibleModelNames(normalizedBaseUrl: string): Promise<string[]> {
  return readOllamaModelList(normalizedBaseUrl, "/v1/models").then((models) =>
    models
      .map((model) => normalizeModelName(model))
      .filter((name): name is string => Boolean(name)),
  );
}

export async function listOllamaModels(baseUrl: string): Promise<string[]> {
  const normalizedBaseUrl = normalizeOllamaRootBaseUrl(baseUrl);
  const models = new Set<string>();

  for (const model of await listOllamaDownloadedModels(normalizedBaseUrl)) {
    models.add(model.name);
  }

  for (const name of await listOllamaCompatibleModelNames(normalizedBaseUrl)) {
    models.add(name);
  }

  return [...models];
}

async function getFirstModelId(baseUrl: string): Promise<string | undefined> {
  return (await listOllamaModels(baseUrl))[0];
}

function normalizeOllamaProviderBaseUrl(baseUrl: string): string {
  return toOllamaApiEndpoint(baseUrl);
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

function createOllamaModel(rootBaseUrl: string, modelId: string, contextWindow?: number) {
  const baseURL = normalizeOllamaProviderBaseUrl(rootBaseUrl);
  const normalizedContextWindow = normalizeOllamaContextWindow(contextWindow);

  logger.info("Creating Ollama model instance", {
    modelId,
    baseURL,
    contextWindow: normalizedContextWindow,
  });

  const provider = createOllama({
    baseURL,
    compatibility: "strict",
    fetch: createOllamaFetch(rootBaseUrl),
  });

  return provider.chat(
    modelId,
    normalizedContextWindow
      ? {
          options: {
            num_ctx: normalizedContextWindow,
          },
        }
      : undefined,
  );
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

export async function inspectOllamaEndpoint(baseUrl: string): Promise<OllamaEndpointInspection> {
  const normalizedBaseUrl = normalizeOllamaRootBaseUrl(baseUrl);
  const endpoint = await resolveEndpoint(normalizedBaseUrl);

  if (!endpoint.available) {
    return {
      available: false,
      baseUrl: normalizedBaseUrl,
      downloadedModels: [],
      runningModels: [],
      models: [],
      message:
        endpoint.failureStatus === 403
          ? createForbiddenOriginMessage(normalizedBaseUrl)
          : `No reachable Ollama service detected at ${normalizedBaseUrl}.`,
    };
  }

  const [downloadedModels, compatibleModelNames, runningModels] = await Promise.all([
    listOllamaDownloadedModels(normalizedBaseUrl),
    listOllamaCompatibleModelNames(normalizedBaseUrl),
    listOllamaRunningModels(normalizedBaseUrl),
  ]);
  const models = [
    ...new Set([
      ...downloadedModels.map((model) => model.name),
      ...compatibleModelNames,
      ...runningModels.map((model) => model.name),
    ]),
  ];
  const detectedModel = models[0];

  if (!detectedModel) {
    return {
      available: true,
      baseUrl: normalizedBaseUrl,
      models,
      downloadedModels,
      runningModels,
      message: `Ollama is reachable at ${normalizedBaseUrl} but no models are available. Pull a model first.`,
    };
  }

  return {
    available: true,
    baseUrl: normalizedBaseUrl,
    detectedModel,
    models,
    downloadedModels,
    runningModels,
    message: `Detected local Ollama service at ${normalizedBaseUrl} with model ${detectedModel}.`,
  };
}

async function getResolvedConfig(
  overrides: AiProviderExecutionContext = {},
): Promise<ResolvedOllamaConfig> {
  const settings = await getOllamaTranslationSettings();
  const baseUrl = normalizeOllamaRootBaseUrl(overrides.baseUrl ?? settings.ollamaBaseUrl);
  const configuredModel = overrides.model || settings.preferredOllamaModel || "";
  const modelId = configuredModel || (await getFirstModelId(baseUrl)) || "";
  const contextWindow = normalizeOllamaContextWindow(
    overrides.contextWindow ?? settings.contextWindow,
  );
  logger.info("Ollama config resolved", {
    baseUrl,
    modelId: modelId || "(none)",
    source: configuredModel ? "configured" : modelId ? "auto-detected" : "missing",
    contextWindow,
  });
  return { baseUrl, modelId, contextWindow };
}

async function createStatus(
  input: AiProviderExecutionContext = {},
  resolvedConfig?: ResolvedOllamaConfig,
): Promise<AiProviderState> {
  const { baseUrl, modelId } = resolvedConfig ?? (await getResolvedConfig(input));
  const inspection = await inspectOllamaEndpoint(baseUrl);
  const resolvedModelId = inspection.detectedModel ?? modelId;
  const ready = inspection.available && Boolean(resolvedModelId);

  const state: AiProviderState = {
    id: "ollama",
    status: ready ? "ready" : "offline",
    available: ready,
    message: inspection.message,
    modelId: resolvedModelId,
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

async function generateViaAiSdk(
  input: AiGenerateInput,
  modelId: string,
  baseUrl: string,
  contextWindow?: number,
) {
  const requestedModel = input.model ?? modelId;
  const normalizedContextWindow = normalizeOllamaContextWindow(
    input.contextWindow ?? contextWindow,
  );
  const ollamaModel = createOllamaModel(baseUrl, requestedModel, normalizedContextWindow);
  const params = {
    model: requestedModel,
    baseUrl,
    hasSystem: Boolean(createSystemPrompt(input)),
    messageCount: createOllamaMessages(input).length,
    temperature: input.generation?.temperature,
    maxOutputTokens: input.generation?.maxTokens,
    contextWindow: normalizedContextWindow,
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
    const { baseUrl, modelId, contextWindow } = resolvedConfig;
    logger.info("Ollama generate starting", { model: modelId, baseUrl, contextWindow });
    await ensureReadyWithResolvedConfig(input, resolvedConfig);

    const result = await generateViaAiSdk(input, modelId, baseUrl, contextWindow);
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
      contextWindow: input.contextWindow,
    });

    return {
      text: result.text,
      providerId: "ollama",
      model: result.model,
    };
  },
};
