import type { AiProviderCredentialEntry } from "~/lib/domains/ai/types";
import { normalizeBaseUrl, readJsonWithTimeout } from "~/lib/domains/ai/runtime/healthcheck";
import { DEFAULT_LM_STUDIO_BASE_URL } from "~/lib/domains/translation/provider-definitions";

interface LmStudioModelListResponse {
  models?: Array<{
    type?: string;
    key?: string;
    id?: string;
    model?: string;
    name?: string;
  }>;
}

interface OpenAiCompatibleModelListResponse {
  data?: Array<{ id?: string; model?: string; name?: string; key?: string; type?: string }>;
  models?: Array<{ id?: string; model?: string; name?: string; key?: string; type?: string }>;
}

export interface LmStudioEndpointInspection {
  available: boolean;
  baseUrl: string;
  models: string[];
  detectedModel?: string;
  message: string;
}

const QUIET_LOCAL_HEALTHCHECK_OPTIONS = { reportErrors: false } as const;

function normalizeModelId(model: unknown): string | null {
  if (typeof model === "string") {
    return model.trim() ? model : null;
  }

  if (!model || typeof model !== "object") {
    return null;
  }

  const candidate = model as {
    id?: unknown;
    key?: unknown;
    model?: unknown;
    name?: unknown;
    type?: unknown;
  };

  if (typeof candidate.type === "string" && candidate.type.toLowerCase() === "embedding") {
    return null;
  }

  const modelId = candidate.key ?? candidate.id ?? candidate.model ?? candidate.name;

  return typeof modelId === "string" && modelId.trim() ? modelId : null;
}

function uniqueModelIds(models: unknown[]): string[] {
  return models
    .map(normalizeModelId)
    .filter(
      (modelId, index, collection): modelId is string =>
        Boolean(modelId) && collection.indexOf(modelId) === index,
    );
}

function extractModelIds(payload: unknown): string[] {
  const candidates = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object"
      ? ((payload as OpenAiCompatibleModelListResponse).data ??
        (payload as OpenAiCompatibleModelListResponse).models ??
        [])
      : [];

  return uniqueModelIds(candidates);
}

function getLmStudioServerRoot(baseUrl: string | undefined): string {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl, DEFAULT_LM_STUDIO_BASE_URL);
  const withoutModelsPath = normalizedBaseUrl.replace(/\/models$/, "");

  return withoutModelsPath.replace(/\/(?:api\/v1|v1|api)$/, "");
}

export function getLmStudioApiBaseUrl(baseUrl?: string): string {
  return `${getLmStudioServerRoot(baseUrl)}/api/v1`;
}

export function getLmStudioOpenAiCompatibleBaseUrl(baseUrl?: string): string {
  return `${getLmStudioServerRoot(baseUrl)}/v1`;
}

export function getLmStudioModelListUrl(baseUrl?: string): string {
  return `${getLmStudioApiBaseUrl(baseUrl)}/models`;
}

function hasAuthorizationHeader(headers: Record<string, string>): boolean {
  return Object.keys(headers).some((key) => key.toLowerCase() === "authorization");
}

function createModelListRequestInit(credentials?: AiProviderCredentialEntry | null): RequestInit {
  const headers = {
    ...credentials?.headers,
  };
  const apiKey = credentials?.apiKey?.trim();

  if (apiKey && !hasAuthorizationHeader(headers)) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  return Object.keys(headers).length > 0
    ? {
        method: "GET",
        headers,
      }
    : { method: "GET" };
}

export async function listLmStudioModels(
  baseUrl?: string,
  credentials?: AiProviderCredentialEntry | null,
): Promise<string[]> {
  const requestInit = createModelListRequestInit(credentials);
  const lmStudioPayload = await readJsonWithTimeout<LmStudioModelListResponse>(
    getLmStudioModelListUrl(baseUrl),
    requestInit,
    undefined,
    QUIET_LOCAL_HEALTHCHECK_OPTIONS,
  );
  const lmStudioModels = extractModelIds(lmStudioPayload);

  if (lmStudioModels.length > 0) {
    return lmStudioModels;
  }

  return [];
}

export async function inspectLmStudioEndpoint(
  baseUrl?: string,
  credentials?: AiProviderCredentialEntry | null,
): Promise<LmStudioEndpointInspection> {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl, DEFAULT_LM_STUDIO_BASE_URL);
  const requestInit = createModelListRequestInit(credentials);
  const lmStudioPayload = await readJsonWithTimeout<LmStudioModelListResponse>(
    getLmStudioModelListUrl(normalizedBaseUrl),
    requestInit,
    undefined,
    QUIET_LOCAL_HEALTHCHECK_OPTIONS,
  );
  const lmStudioModels = extractModelIds(lmStudioPayload);

  if (lmStudioPayload) {
    const detectedModel = lmStudioModels[0];
    return {
      available: true,
      baseUrl: normalizedBaseUrl,
      models: lmStudioModels,
      detectedModel,
      message: detectedModel
        ? `Detected LM Studio service at ${normalizedBaseUrl} with model ${detectedModel}.`
        : `Detected LM Studio service at ${normalizedBaseUrl}, but no models are loaded.`,
    };
  }

  return {
    available: false,
    baseUrl: normalizedBaseUrl,
    models: [],
    message: `No reachable LM Studio service detected at ${normalizedBaseUrl}.`,
  };
}
