import { webLlmAiProvider } from "~/lib/ai/providers/webllm";
import { ollamaAiProvider, inspectOllamaEndpoint } from "~/lib/ai/providers/ollama";
import { getAiCatalogSnapshot } from "~/lib/ai/catalog";
import { getAiProviderCredentials } from "~/lib/ai/credentials";
import { getAiProviderHealthSnapshot, setAiProviderHealthSnapshot } from "~/lib/ai/health";
import { createAiModelRef, normalizeAiModelRefs, parseAiModelRef } from "~/lib/ai/model-ref";
import {
  generateWithOpenAiCompatibleProvider,
  translateWithOpenAiCompatibleProvider,
} from "~/lib/ai/openai-compatible";
import { fetchWithTimeout, probeHttpEndpoint } from "~/lib/ai/runtime/healthcheck";
import type {
  AiCatalogProvider,
  AiGatewayCandidate,
  AiGatewayExecutionResult,
  AiGenerateInput,
  AiGenerateResult,
  AiHealthStore,
  AiModelRef,
  AiProviderHealthSnapshot,
  AiSettings,
  AiTranslateInput,
  AiTranslateResult,
  ResolvedAiExecutionConfig,
} from "~/lib/ai/types";
import { getSettings } from "~/lib/storage/settings";
import { setStoredAiProviderState } from "~/lib/ai/runtime/model-state";

const RETRYABLE_ERROR_PATTERN = /timeout|timed out|fetch|network|offline|ECONN|abort|not ready/i;

function normalizeProviderIds(providerIds: readonly string[]): string[] {
  return providerIds.filter(
    (providerId, index, collection) =>
      Boolean(providerId) && collection.indexOf(providerId) === index,
  );
}

function isProviderEnabled(providerId: string, settings: AiSettings): boolean {
  if (settings.disabledProviders.includes(providerId)) {
    return false;
  }

  if (settings.enabledProviders.length === 0) {
    return true;
  }

  return settings.enabledProviders.includes(providerId);
}

function getProviderDefaultModel(
  providerId: string,
  provider: AiCatalogProvider,
  settings: AiSettings,
): AiModelRef | undefined {
  const configuredDefaultModel = settings.providerOverrides[providerId]?.defaultModel?.trim();
  if (configuredDefaultModel) {
    return createAiModelRef(providerId, configuredDefaultModel);
  }

  return provider.defaultModel;
}

function isRetryableError(error: unknown): boolean {
  return error instanceof Error && RETRYABLE_ERROR_PATTERN.test(error.message);
}

async function withTimeout<T>(
  timeoutMs: number | false | undefined,
  run: () => Promise<T>,
): Promise<T> {
  if (!timeoutMs || timeoutMs <= 0) {
    return run();
  }

  return await Promise.race([
    run(),
    new Promise<T>((_, reject) => {
      globalThis.setTimeout(
        () => reject(new Error(`AI request timed out after ${timeoutMs}ms.`)),
        timeoutMs,
      );
    }),
  ]);
}

function mergeHeaders(
  ...headerSets: Array<Record<string, string> | undefined>
): Record<string, string> | undefined {
  const merged = Object.assign({}, ...headerSets.filter(Boolean));
  return Object.keys(merged).length > 0 ? merged : undefined;
}

async function resolveExecutionConfig(
  provider: AiCatalogProvider,
  settings: AiSettings,
  modelRef: AiModelRef,
  task: "translation" | "structured-detection" | "general",
): Promise<ResolvedAiExecutionConfig | null> {
  const parsed = parseAiModelRef(modelRef);
  if (!parsed || parsed.providerId !== provider.id) {
    return null;
  }

  const model = provider.models[parsed.modelId];
  const providerOverride = settings.providerOverrides[provider.id];
  const customProvider = settings.customProviders[provider.id];
  const modelOptions = {
    ...customProvider?.models?.[parsed.modelId],
    ...providerOverride?.modelOptions?.[parsed.modelId],
  };
  if (modelOptions?.disabled) {
    return null;
  }

  const credentials = await getAiProviderCredentials(provider.id);
  const baseUrl =
    providerOverride?.options?.baseUrl ??
    customProvider?.options?.baseUrl ??
    customProvider?.baseUrl ??
    providerOverride?.apiUrl ??
    provider.apiUrl;
  const headers = mergeHeaders(
    customProvider?.headers,
    customProvider?.options?.defaultHeaders,
    providerOverride?.options?.defaultHeaders,
    credentials?.headers,
    credentials?.apiKey ? { Authorization: `Bearer ${credentials.apiKey}` } : undefined,
  );

  return {
    providerId: provider.id,
    providerLabel: provider.label,
    modelRef,
    modelId: parsed.modelId,
    catalogSource: provider.catalogSource,
    transport: provider.transport,
    baseUrl,
    headers,
    timeoutMs:
      providerOverride?.options?.timeoutMs ??
      customProvider?.options?.timeoutMs ??
      settings.timeoutMs,
    chunkTimeoutMs:
      providerOverride?.options?.chunkTimeoutMs ?? customProvider?.options?.chunkTimeoutMs,
    healthcheckPath:
      providerOverride?.options?.healthcheckPath ??
      customProvider?.options?.healthcheckPath ??
      "/models",
    loadPolicy: providerOverride?.options?.loadPolicy ?? customProvider?.options?.loadPolicy,
    generation:
      task === "translation"
        ? modelOptions
        : {
            ...modelOptions,
          },
  };
}

function parseModelDiscoveryPayload(payload: unknown): string[] {
  if (Array.isArray(payload)) {
    return payload
      .map((item) =>
        typeof item === "string"
          ? item
          : item && typeof item === "object" && "id" in item && typeof item.id === "string"
            ? item.id
            : undefined,
      )
      .filter(
        (modelId, index, collection): modelId is string =>
          Boolean(modelId) && collection.indexOf(modelId) === index,
      );
  }

  if (!payload || typeof payload !== "object") {
    return [];
  }

  const data = "data" in payload ? (payload as { data?: unknown }).data : undefined;
  if (Array.isArray(data)) {
    return data
      .map((item) =>
        item && typeof item === "object" && "id" in item && typeof item.id === "string"
          ? item.id
          : undefined,
      )
      .filter(
        (modelId, index, collection): modelId is string =>
          Boolean(modelId) && collection.indexOf(modelId) === index,
      );
  }

  return [];
}

async function createHealthSnapshot(
  config: ResolvedAiExecutionConfig,
): Promise<AiProviderHealthSnapshot> {
  const startedAt = Date.now();

  if (config.providerId === "ollama") {
    const inspection = await inspectOllamaEndpoint(config.baseUrl ?? "http://127.0.0.1:11434");
    const snapshot: AiProviderHealthSnapshot = {
      providerId: config.providerId,
      status: inspection.available ? "ready" : "offline",
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      availableModels: inspection.models,
      error: inspection.available ? undefined : inspection.message,
      resolvedBaseUrl: inspection.baseUrl,
      modelId: inspection.detectedModel ?? config.modelId,
      catalogSource: config.catalogSource,
    };
    await setStoredAiProviderState({
      id: config.providerId,
      status: snapshot.status,
      available: snapshot.status === "ready",
      message: snapshot.error ?? `${config.providerLabel} is ready.`,
      modelId: snapshot.modelId,
      updatedAt: Date.now(),
    });
    return snapshot;
  }

  if (config.providerId === "webllm") {
    const status = await webLlmAiProvider.getStatus({
      model: config.modelId,
      currentHost: "offscreen",
    });
    return {
      providerId: config.providerId,
      status: status.status,
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      availableModels: status.modelId ? [status.modelId] : [config.modelId],
      error: status.available ? undefined : status.message,
      modelId: status.modelId ?? config.modelId,
      catalogSource: config.catalogSource,
    };
  }

  if (!config.baseUrl) {
    return {
      providerId: config.providerId,
      status: "unavailable",
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      error: `${config.providerLabel} requires a configured base URL.`,
      modelId: config.modelId,
      catalogSource: config.catalogSource,
    };
  }

  const path = config.healthcheckPath || "/models";
  let available = false;
  let availableModels: string[] = [];

  try {
    const response = await fetchWithTimeout(
      `${config.baseUrl}${path}`,
      {
        method: "GET",
        headers: config.headers,
      },
      2_500,
    );
    available = response.ok;
    if (response.ok) {
      availableModels = parseModelDiscoveryPayload(await response.json());
    }
  } catch {
    available = await probeHttpEndpoint(config.baseUrl, path, 2_500);
  }

  return {
    providerId: config.providerId,
    status: available ? "ready" : "offline",
    checkedAt: new Date().toISOString(),
    latencyMs: Date.now() - startedAt,
    availableModels,
    resolvedBaseUrl: config.baseUrl,
    error: available ? undefined : `No reachable endpoint detected at ${config.baseUrl}${path}.`,
    modelId: config.modelId,
    catalogSource: config.catalogSource,
  };
}

async function getFreshHealthSnapshot(
  config: ResolvedAiExecutionConfig,
  options: { force?: boolean } = {},
): Promise<AiProviderHealthSnapshot> {
  const cached = await getAiProviderHealthSnapshot(config.providerId);
  if (!options.force && cached && Date.now() - Date.parse(cached.checkedAt) < 5 * 60 * 1000) {
    return cached;
  }

  const snapshot = await createHealthSnapshot(config);
  await setAiProviderHealthSnapshot(snapshot);
  return snapshot;
}

export async function refreshAiGatewayProviderHealth(
  providerId: string,
  options: {
    settings?: Awaited<ReturnType<typeof getSettings>>;
  } = {},
): Promise<AiProviderHealthSnapshot> {
  const settings = options.settings ?? (await getSettings());
  const catalog = await getAiCatalogSnapshot(settings.ai);
  const provider = catalog.providers[providerId];
  if (!provider) {
    throw new Error(`Unknown AI provider ${providerId}.`);
  }

  const modelRef =
    getProviderDefaultModel(providerId, provider, settings.ai) ??
    Object.values(provider.models)[0]?.modelRef;
  if (!modelRef) {
    const snapshot: AiProviderHealthSnapshot = {
      providerId,
      status: "unavailable",
      checkedAt: new Date().toISOString(),
      error: `${provider.label} does not expose a default model yet.`,
      catalogSource: provider.catalogSource,
    };
    await setAiProviderHealthSnapshot(snapshot);
    return snapshot;
  }

  const resolved = await resolveExecutionConfig(provider, settings.ai, modelRef, "general");
  if (!resolved) {
    const snapshot: AiProviderHealthSnapshot = {
      providerId,
      status: "unavailable",
      checkedAt: new Date().toISOString(),
      error: `${provider.label} could not resolve execution config for ${modelRef}.`,
      catalogSource: provider.catalogSource,
    };
    await setAiProviderHealthSnapshot(snapshot);
    return snapshot;
  }

  return getFreshHealthSnapshot(resolved, {
    force: true,
  });
}

async function executeResolvedGenerationCandidate(
  candidate: ResolvedAiExecutionConfig,
  input: AiGenerateInput,
): Promise<AiGenerateResult> {
  if (candidate.providerId === "ollama") {
    return ollamaAiProvider.generate({
      ...input,
      model: candidate.modelId,
      baseUrl: candidate.baseUrl,
      headers: candidate.headers,
      timeoutMs: input.timeoutMs ?? candidate.timeoutMs,
    });
  }

  if (candidate.providerId === "webllm") {
    return webLlmAiProvider.generate({
      ...input,
      model: candidate.modelId,
      timeoutMs: input.timeoutMs ?? candidate.timeoutMs,
      currentHost: "offscreen",
    });
  }

  return generateWithOpenAiCompatibleProvider(candidate, {
    ...input,
    model: candidate.modelId,
    baseUrl: candidate.baseUrl,
    headers: candidate.headers,
    timeoutMs: input.timeoutMs ?? candidate.timeoutMs,
  });
}

async function executeResolvedTranslationCandidate(
  candidate: ResolvedAiExecutionConfig,
  input: AiTranslateInput,
): Promise<AiTranslateResult> {
  if (candidate.providerId === "ollama") {
    return ollamaAiProvider.translate({
      ...input,
      model: candidate.modelId,
      baseUrl: candidate.baseUrl,
      headers: candidate.headers,
      timeoutMs: input.timeoutMs ?? candidate.timeoutMs,
    });
  }

  if (candidate.providerId === "webllm") {
    return webLlmAiProvider.translate({
      ...input,
      model: candidate.modelId,
      timeoutMs: input.timeoutMs ?? candidate.timeoutMs,
      currentHost: "offscreen",
    });
  }

  return translateWithOpenAiCompatibleProvider(candidate, {
    ...input,
    model: candidate.modelId,
    baseUrl: candidate.baseUrl,
    headers: candidate.headers,
    timeoutMs: input.timeoutMs ?? candidate.timeoutMs,
  });
}

export async function translateTextsWithAiGatewayCandidate(
  candidate: AiGatewayCandidate,
  input: {
    sourceLanguage?: string;
    targetLanguage: string;
    texts: string[];
  },
  options: {
    retryCount?: number;
  } = {},
): Promise<AiGatewayExecutionResult & { texts: string[] }> {
  const retryCount = options.retryCount ?? 0;
  const texts: string[] = [];

  for (const text of input.texts) {
    const result = await executeWithGatewayFallback(
      [candidate],
      retryCount,
      async (resolvedCandidate) =>
        executeResolvedTranslationCandidate(resolvedCandidate, {
          sourceLang: input.sourceLanguage,
          targetLang: input.targetLanguage,
          text,
          model: resolvedCandidate.modelId,
        }),
    );

    texts.push(result.text);
  }

  return {
    providerId: candidate.providerId,
    modelRef: candidate.modelRef,
    modelId: candidate.modelId,
    text: texts[0] ?? "",
    texts,
  };
}

export async function inspectAiGatewayCandidates(options: {
  task: "translation" | "structured-detection" | "general";
  settings?: Awaited<ReturnType<typeof getSettings>>;
  forceCatalogRefresh?: boolean;
}): Promise<AiGatewayCandidate[]> {
  const settings = options.settings ?? (await getSettings());
  const catalog = await getAiCatalogSnapshot(settings.ai, {
    forceRefresh: options.forceCatalogRefresh,
  });
  const primaryModelRefs = normalizeAiModelRefs(
    options.task === "structured-detection"
      ? [settings.ai.smallModel, settings.ai.model]
      : [settings.ai.model],
  );
  const directModelRefs = normalizeAiModelRefs([
    ...primaryModelRefs,
    ...settings.ai.fallbackModels,
  ]);

  const fallbackFromProviders =
    directModelRefs.length === 0
      ? normalizeProviderIds(settings.ai.enabledProviders)
          .map((providerId) => {
            const provider = catalog.providers[providerId];
            if (!provider) {
              return undefined;
            }
            return getProviderDefaultModel(providerId, provider, settings.ai);
          })
          .filter((modelRef): modelRef is AiModelRef => Boolean(modelRef))
      : [];

  const modelRefs = normalizeAiModelRefs([...directModelRefs, ...fallbackFromProviders]);
  const candidates: AiGatewayCandidate[] = [];

  for (const [index, modelRef] of modelRefs.entries()) {
    const parsed = parseAiModelRef(modelRef);
    if (!parsed) {
      continue;
    }

    const provider = catalog.providers[parsed.providerId];
    if (!provider || !isProviderEnabled(provider.id, settings.ai)) {
      continue;
    }

    const resolved = await resolveExecutionConfig(provider, settings.ai, modelRef, options.task);
    if (!resolved) {
      continue;
    }

    const health = await getFreshHealthSnapshot(resolved);
    candidates.push({
      ...resolved,
      order: index,
      reason:
        index === 0
          ? `Selected primary model ${resolved.modelRef}.`
          : `Selected fallback model ${resolved.modelRef}.`,
      health,
    });
  }

  return candidates;
}

async function executeWithGatewayFallback<T>(
  candidates: AiGatewayCandidate[],
  retryCount: number,
  executeCandidate: (candidate: AiGatewayCandidate) => Promise<T>,
): Promise<T> {
  let lastError: unknown;

  for (const candidate of candidates) {
    const health = candidate.health ?? (await getFreshHealthSnapshot(candidate));
    if (health.status !== "ready") {
      lastError = new Error(
        health.error ?? `${candidate.providerLabel} is not ready for ${candidate.modelRef}.`,
      );
      continue;
    }

    const attempts = Math.max(1, retryCount + 1);
    for (let attemptIndex = 0; attemptIndex < attempts; attemptIndex += 1) {
      try {
        return await withTimeout(candidate.timeoutMs, () => executeCandidate(candidate));
      } catch (error: unknown) {
        lastError = error;
        if (!isRetryableError(error) || attemptIndex >= attempts - 1) {
          break;
        }
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("No AI gateway candidate could complete the request.");
}

export async function generateWithAiGateway(
  input: AiGenerateInput,
  options: {
    task?: "translation" | "structured-detection" | "general";
    settings?: Awaited<ReturnType<typeof getSettings>>;
  } = {},
): Promise<AiGatewayExecutionResult> {
  const settings = options.settings ?? (await getSettings());
  const candidates = await inspectAiGatewayCandidates({
    task: options.task ?? input.generation?.kind ?? "general",
    settings,
  });

  const result = await executeWithGatewayFallback(
    candidates,
    settings.ai.retryCount,
    async (candidate) =>
      executeResolvedGenerationCandidate(candidate, {
        ...input,
        model: candidate.modelId,
      }),
  );

  const parsed = parseAiModelRef(
    createAiModelRef(result.providerId, result.model ?? candidates[0]?.modelId ?? "unknown"),
  );

  return {
    providerId: result.providerId,
    modelRef: createAiModelRef(result.providerId, parsed?.modelId ?? result.model ?? "unknown"),
    modelId: parsed?.modelId ?? result.model ?? "unknown",
    text: result.text,
    raw: result.raw,
  };
}

export async function translateWithAiGateway(
  input: AiTranslateInput,
  options: {
    settings?: Awaited<ReturnType<typeof getSettings>>;
  } = {},
): Promise<AiGatewayExecutionResult> {
  const settings = options.settings ?? (await getSettings());
  const candidates = await inspectAiGatewayCandidates({
    task: "translation",
    settings,
  });

  const result = await executeWithGatewayFallback(
    candidates,
    settings.ai.retryCount,
    async (candidate) =>
      executeResolvedTranslationCandidate(candidate, {
        ...input,
        model: candidate.modelId,
      }),
  );

  return {
    providerId: result.providerId,
    modelRef: createAiModelRef(
      result.providerId,
      result.model ?? candidates[0]?.modelId ?? "unknown",
    ),
    modelId: result.model ?? candidates[0]?.modelId ?? "unknown",
    text: result.text,
  };
}
