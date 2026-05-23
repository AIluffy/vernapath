import type {
  AiCatalogModel,
  AiCatalogProvider,
  AiCatalogSnapshot,
  AiHealthStore,
  AiSettings,
  OpenAiCompatibleProviderConfig,
} from "~/lib/domains/ai/types";
import { createAiModelRef } from "~/lib/domains/ai/model-ref";
import { getAiHealthStore } from "~/lib/domains/ai/health";
import { DEFAULT_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import { fetchWithTimeout } from "~/lib/domains/ai/runtime/healthcheck";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { storageLocalGet, storageLocalSet } from "~/lib/platform/storage/local";

const MODELS_DEV_CATALOG_URL = "https://models.dev/api.json";
const DEFAULT_CATALOG_MAX_AGE_HOURS = 24;
const DEFAULT_OLLAMA_MODEL = "llama3.2:3b";
const DEFAULT_WEBLLM_MODELS = [
  DEFAULT_WEBLLM_MODEL,
  "Qwen2.5-3B-Instruct-q4f16_1-MLC",
  "Qwen2.5-7B-Instruct-q4f16_1-MLC",
] as const;

interface ModelsDevCatalogModelPayload {
  id?: string;
  name?: string;
  family?: string;
  attachment?: boolean;
  reasoning?: boolean;
  tool_call?: boolean;
  temperature?: boolean;
  knowledge?: string;
  release_date?: string;
  last_updated?: string;
  modalities?: {
    input?: string[];
    output?: string[];
  };
  open_weights?: boolean;
  cost?: {
    input?: number;
    output?: number;
  };
  limit?: {
    context?: number;
    output?: number;
  };
}

interface ModelsDevCatalogProviderPayload {
  id?: string;
  name?: string;
  api?: string;
  doc?: string;
  npm?: string;
  env?: string[];
  models?: Record<string, ModelsDevCatalogModelPayload>;
}

type StoredModelsDevCatalog = Pick<AiCatalogSnapshot, "providers" | "updatedAt" | "source">;

function normalizeModelIds(modelIds: readonly (string | undefined)[]): string[] {
  return modelIds.filter(
    (modelId, index, collection): modelId is string =>
      Boolean(modelId) && collection.indexOf(modelId) === index,
  );
}

function createCatalogModel(
  providerId: string,
  modelId: string,
  input: Partial<AiCatalogModel>,
): AiCatalogModel {
  return {
    id: modelId,
    name: input.name ?? modelId,
    providerId,
    modelRef: createAiModelRef(providerId, modelId),
    inputModalities: input.inputModalities ?? ["text"],
    outputModalities: input.outputModalities ?? ["text"],
    catalogSource: input.catalogSource ?? "models.dev",
    family: input.family,
    attachment: input.attachment,
    reasoning: input.reasoning,
    toolCall: input.toolCall,
    temperature: input.temperature,
    knowledge: input.knowledge,
    releaseDate: input.releaseDate,
    lastUpdated: input.lastUpdated,
    openWeights: input.openWeights,
    contextWindow: input.contextWindow,
    outputLimit: input.outputLimit,
    costInput: input.costInput,
    costOutput: input.costOutput,
  };
}

function createCatalogProvider(
  providerId: string,
  input: Partial<AiCatalogProvider>,
): AiCatalogProvider {
  return {
    id: providerId,
    name: input.name ?? providerId,
    label: input.label ?? input.name ?? providerId,
    transport: input.transport ?? "http-api",
    available: input.available ?? true,
    catalogSource: input.catalogSource ?? "models.dev",
    apiUrl: input.apiUrl,
    docUrl: input.docUrl,
    npmPackage: input.npmPackage,
    logoUrl: input.logoUrl,
    env: input.env,
    defaultModel: input.defaultModel,
    models: input.models ?? {},
  };
}

function parseModelsDevCatalogProvider(
  providerId: string,
  payload: ModelsDevCatalogProviderPayload,
): AiCatalogProvider {
  const models = Object.fromEntries(
    Object.entries(payload.models ?? {}).map(([modelId, model]) => [
      modelId,
      createCatalogModel(providerId, model.id?.trim() || modelId, {
        name: model.name?.trim() || modelId,
        family: model.family,
        attachment: model.attachment,
        reasoning: model.reasoning,
        toolCall: model.tool_call,
        temperature: model.temperature,
        knowledge: model.knowledge,
        releaseDate: model.release_date,
        lastUpdated: model.last_updated,
        inputModalities: model.modalities?.input ?? ["text"],
        outputModalities: model.modalities?.output ?? ["text"],
        openWeights: model.open_weights,
        contextWindow: model.limit?.context,
        outputLimit: model.limit?.output,
        costInput: model.cost?.input,
        costOutput: model.cost?.output,
        catalogSource: "models.dev",
      }),
    ]),
  );

  const defaultModel = Object.values(models)[0]?.modelRef;
  return createCatalogProvider(providerId, {
    name: payload.name?.trim() || providerId,
    label: payload.name?.trim() || providerId,
    apiUrl: payload.api?.trim(),
    docUrl: payload.doc?.trim(),
    npmPackage: payload.npm?.trim(),
    logoUrl: `https://models.dev/logos/${providerId}.svg`,
    env: payload.env?.map((item) => item.trim()).filter(Boolean),
    transport: "http-api",
    catalogSource: "models.dev",
    defaultModel,
    models,
  });
}

function createLocalOverlayProviders(
  settings: AiSettings,
  healthStore: AiHealthStore,
): Record<string, AiCatalogProvider> {
  const providers: Record<string, AiCatalogProvider> = {};

  const ollamaModelIds = normalizeModelIds([
    ...(healthStore.providers.ollama?.availableModels ?? []),
    settings.providerOverrides.ollama?.defaultModel,
    DEFAULT_OLLAMA_MODEL,
  ]);
  providers.ollama = createCatalogProvider("ollama", {
    name: "Ollama",
    label: "Ollama",
    apiUrl: settings.providerOverrides.ollama?.options?.baseUrl,
    transport: "http-api",
    catalogSource: "local-overlay",
    defaultModel: createAiModelRef("ollama", ollamaModelIds[0] ?? DEFAULT_OLLAMA_MODEL),
    models: Object.fromEntries(
      ollamaModelIds.map((modelId) => [
        modelId,
        createCatalogModel("ollama", modelId, {
          name: modelId,
          catalogSource: "local-overlay",
        }),
      ]),
    ),
  });

  const webllmModelIds = normalizeModelIds([
    settings.providerOverrides.webllm?.defaultModel,
    settings.smallModel?.startsWith("webllm/") ? settings.smallModel.slice("webllm/".length) : "",
    ...DEFAULT_WEBLLM_MODELS,
  ]);
  providers.webllm = createCatalogProvider("webllm", {
    name: "WebLLM",
    label: "WebLLM",
    transport: "browser-direct",
    catalogSource: "local-overlay",
    defaultModel: createAiModelRef("webllm", webllmModelIds[0] ?? DEFAULT_WEBLLM_MODELS[0]),
    models: Object.fromEntries(
      webllmModelIds.map((modelId) => [
        modelId,
        createCatalogModel("webllm", modelId, {
          name: modelId,
          catalogSource: "local-overlay",
        }),
      ]),
    ),
  });

  const lmstudioConfig = settings.customProviders.lmstudio;
  if (lmstudioConfig) {
    providers.lmstudio = createCustomProviderCatalogEntry(lmstudioConfig);
  }

  return providers;
}

function createCustomProviderCatalogEntry(
  config: OpenAiCompatibleProviderConfig,
): AiCatalogProvider {
  const modelIds = normalizeModelIds([
    config.defaultModel,
    ...(config.modelAllowlist ?? []),
    ...Object.keys(config.models ?? {}),
  ]);

  return createCatalogProvider(config.providerId, {
    name: config.label,
    label: config.label,
    apiUrl: config.baseUrl,
    transport: "http-api",
    catalogSource: "custom-provider",
    defaultModel: modelIds[0] ? createAiModelRef(config.providerId, modelIds[0]) : undefined,
    models: Object.fromEntries(
      modelIds.map((modelId) => [
        modelId,
        createCatalogModel(config.providerId, modelId, {
          name: modelId,
          catalogSource: "custom-provider",
        }),
      ]),
    ),
  });
}

export async function getStoredAiCatalogSnapshot(): Promise<StoredModelsDevCatalog | null> {
  const stored = await storageLocalGet<StoredModelsDevCatalog>(STORAGE_KEYS.aiCatalog);
  const snapshot = stored[STORAGE_KEYS.aiCatalog] as StoredModelsDevCatalog | undefined;
  if (!snapshot?.providers || !snapshot?.updatedAt) {
    return null;
  }

  return snapshot;
}

async function setStoredAiCatalogSnapshot(snapshot: StoredModelsDevCatalog): Promise<void> {
  await storageLocalSet({
    [STORAGE_KEYS.aiCatalog]: snapshot,
  });
}

function isCatalogFresh(updatedAt: string, maxAgeHours: number): boolean {
  const updatedAtMs = Date.parse(updatedAt);
  if (!Number.isFinite(updatedAtMs)) {
    return false;
  }

  return Date.now() - updatedAtMs < maxAgeHours * 60 * 60 * 1000;
}

export async function fetchModelsDevCatalogSnapshot(): Promise<StoredModelsDevCatalog> {
  const response = await fetchWithTimeout(
    MODELS_DEV_CATALOG_URL,
    {
      method: "GET",
    },
    3_000,
  );
  if (!response.ok) {
    throw new Error(`models.dev catalog request failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as Record<string, ModelsDevCatalogProviderPayload>;
  const providers = Object.fromEntries(
    Object.entries(payload).map(([providerId, provider]) => [
      providerId,
      parseModelsDevCatalogProvider(providerId, provider),
    ]),
  );

  return {
    providers,
    updatedAt: new Date().toISOString(),
    source: "network",
  };
}

export async function refreshAiCatalog(settings: AiSettings): Promise<AiCatalogSnapshot> {
  const remoteSnapshot = await fetchModelsDevCatalogSnapshot();
  await setStoredAiCatalogSnapshot(remoteSnapshot);
  return buildAiCatalogSnapshot(settings, remoteSnapshot, await getAiHealthStore());
}

export async function getAiCatalogSnapshot(
  settings: AiSettings,
  options: {
    forceRefresh?: boolean;
    maxAgeHours?: number;
  } = {},
): Promise<AiCatalogSnapshot> {
  const maxAgeHours =
    options.maxAgeHours ?? settings.catalogMaxAgeHours ?? DEFAULT_CATALOG_MAX_AGE_HOURS;
  const cachedSnapshot = await getStoredAiCatalogSnapshot();

  if (
    !options.forceRefresh &&
    cachedSnapshot &&
    isCatalogFresh(cachedSnapshot.updatedAt, maxAgeHours)
  ) {
    return buildAiCatalogSnapshot(settings, cachedSnapshot, await getAiHealthStore());
  }

  try {
    return await refreshAiCatalog(settings);
  } catch (error: unknown) {
    reportSuppressedError("ai-catalog", "Failed to refresh AI catalog.", error);
    if (cachedSnapshot) {
      return buildAiCatalogSnapshot(
        settings,
        {
          ...cachedSnapshot,
          source: "cache",
        },
        await getAiHealthStore(),
      );
    }

    return buildAiCatalogSnapshot(
      settings,
      {
        providers: {},
        updatedAt: new Date(0).toISOString(),
        source: "fallback",
      },
      await getAiHealthStore(),
    );
  }
}

function buildAiCatalogSnapshot(
  settings: AiSettings,
  remoteSnapshot: StoredModelsDevCatalog,
  healthStore: AiHealthStore,
): AiCatalogSnapshot {
  const providers: Record<string, AiCatalogProvider> = {
    ...remoteSnapshot.providers,
    ...createLocalOverlayProviders(settings, healthStore),
  };

  for (const config of Object.values(settings.customProviders)) {
    providers[config.providerId] = createCustomProviderCatalogEntry(config);
  }

  return {
    providers,
    updatedAt: remoteSnapshot.updatedAt,
    source: remoteSnapshot.source,
  };
}

export function listAiCatalogProviders(snapshot: AiCatalogSnapshot): AiCatalogProvider[] {
  return Object.values(snapshot.providers).sort((left, right) =>
    left.label.localeCompare(right.label),
  );
}

export function listAiCatalogModels(snapshot: AiCatalogSnapshot): AiCatalogModel[] {
  return listAiCatalogProviders(snapshot).flatMap((provider) =>
    Object.values(provider.models).sort((left, right) => left.name.localeCompare(right.name)),
  );
}
