import { getAiCatalogSnapshot } from "~/lib/domains/ai/catalog";
import { getAiProviderCredentials } from "~/lib/domains/ai/credentials";
import { getAiProviderHealthSnapshot, setAiProviderHealthSnapshot } from "~/lib/domains/ai/health";
import {
  createAiModelRef,
  normalizeAiModelRefs,
  parseAiModelRef,
} from "~/lib/domains/ai/model-ref";
import {
  generateWithOpenAiCompatibleProvider,
  translateWithOpenAiCompatibleProvider,
} from "~/lib/domains/ai/openai-compatible";
import { ollamaAiProvider, inspectOllamaEndpoint } from "~/lib/domains/ai/providers/ollama";
import {
  generateWithWebLlmRuntime,
  getWebLlmProviderState,
  translateWithWebLlmRuntime,
} from "~/lib/domains/ai/runtime/webllm-runtime";
import { fetchWithTimeout, probeHttpEndpoint } from "~/lib/domains/ai/runtime/healthcheck";
import { setStoredAiProviderState } from "~/lib/domains/ai/runtime/model-state";
import type {
  AiCatalogProvider,
  AiGatewayCandidate,
  AiGatewayExecutionResult,
  AiGenerateInput,
  AiGenerateResult,
  AiModelRef,
  AiProviderHealthSnapshot,
  AiResolvedProviderInput,
  AiSettings,
  AiTranslateInput,
  AiTranslateResult,
  ResolvedAiExecutionConfig,
} from "~/lib/domains/ai/types";
import { getSettings, type ExtensionSettings } from "~/lib/platform/storage/settings";
import { dedupe } from "~/utils";

const RETRYABLE_ERROR_PATTERN = /timeout|timed out|fetch|network|offline|ECONN|abort|not ready/i;
const BACKGROUND_HOSTED_AI_PROVIDER_IDS = new Set(["gateway", "lmstudio", "ollama"]);

function normalizeProviderIds(providerIds: readonly string[]): string[] {
  return dedupe(providerIds.filter(Boolean));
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

function getSyntheticProviderLabel(providerId: string): string {
  if (providerId === "gateway") {
    return "AI Gateway";
  }

  if (providerId === "lmstudio") {
    return "LM Studio";
  }

  if (providerId === "mock") {
    return "Mock AI";
  }

  return providerId;
}

async function resolveSyntheticExecutionConfig(
  input: AiResolvedProviderInput,
  settings: AiSettings,
  task: "translation" | "structured-detection" | "general",
): Promise<ResolvedAiExecutionConfig> {
  const providerOverride = settings.providerOverrides[input.providerId];
  const customProvider = settings.customProviders[input.providerId];
  const modelOptions = {
    ...customProvider?.models?.[input.modelId],
    ...providerOverride?.modelOptions?.[input.modelId],
  };
  if (modelOptions?.disabled) {
    throw new Error(`${input.providerId} model ${input.modelId} is disabled.`);
  }

  const credentials = await getAiProviderCredentials(input.providerId);
  const baseUrl =
    input.baseUrl ??
    providerOverride?.options?.baseUrl ??
    customProvider?.options?.baseUrl ??
    customProvider?.baseUrl ??
    providerOverride?.apiUrl;

  return {
    providerId: input.providerId,
    providerLabel: customProvider?.label ?? getSyntheticProviderLabel(input.providerId),
    modelRef: createAiModelRef(input.providerId, input.modelId),
    modelId: input.modelId,
    catalogSource: customProvider ? "custom-provider" : "local-overlay",
    transport: input.transport,
    baseUrl,
    headers: mergeHeaders(
      customProvider?.headers,
      customProvider?.options?.defaultHeaders,
      providerOverride?.options?.defaultHeaders,
      credentials?.headers,
      credentials?.apiKey ? { Authorization: `Bearer ${credentials.apiKey}` } : undefined,
    ),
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
    return dedupe(
      payload
        .map((item) =>
          typeof item === "string"
            ? item
            : item && typeof item === "object" && "id" in item && typeof item.id === "string"
              ? item.id
              : undefined,
        )
        .filter((modelId): modelId is string => Boolean(modelId)),
    );
  }

  if (!payload || typeof payload !== "object") {
    return [];
  }

  const data = "data" in payload ? (payload as { data?: unknown }).data : undefined;
  if (Array.isArray(data)) {
    return dedupe(
      data
        .map((item) =>
          item && typeof item === "object" && "id" in item && typeof item.id === "string"
            ? item.id
            : undefined,
        )
        .filter((modelId): modelId is string => Boolean(modelId)),
    );
  }

  return [];
}

async function createHealthSnapshot(
  config: ResolvedAiExecutionConfig,
): Promise<AiProviderHealthSnapshot> {
  const startedAt = Date.now();

  if (config.providerId === "ollama") {
    const inspection = await inspectOllamaEndpoint(config.baseUrl ?? "http://localhost:11434");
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
    const status = await getWebLlmProviderState(config.modelId);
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
    settings?: ExtensionSettings;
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

type ResolvedProviderInput = AiGenerateInput | AiTranslateInput;
type ResolvedProviderDispatcher<TInput extends ResolvedProviderInput, TResult> = {
  ollama(input: TInput): Promise<TResult>;
  webllm(input: TInput, modelId: string): Promise<TResult>;
  openAiCompatible(candidate: ResolvedAiExecutionConfig, input: TInput): Promise<TResult>;
};

function createResolvedProviderInput<TInput extends ResolvedProviderInput>(
  candidate: ResolvedAiExecutionConfig,
  input: TInput,
): TInput {
  return {
    ...input,
    model: candidate.modelId,
    baseUrl: candidate.baseUrl,
    headers: candidate.headers,
    timeoutMs: input.timeoutMs ?? candidate.timeoutMs,
  };
}

function createResolvedBrowserRuntimeInput<TInput extends ResolvedProviderInput>(
  candidate: ResolvedAiExecutionConfig,
  input: TInput,
): TInput {
  return {
    ...input,
    model: candidate.modelId,
    timeoutMs: input.timeoutMs ?? candidate.timeoutMs,
  };
}

function resolveProviderDispatcher<TInput extends ResolvedProviderInput, TResult>(
  dispatcher: ResolvedProviderDispatcher<TInput, TResult>,
): (candidate: ResolvedAiExecutionConfig, input: TInput) => Promise<TResult> {
  return async (candidate, input) => {
    if (candidate.providerId === "ollama") {
      return dispatcher.ollama(createResolvedProviderInput(candidate, input));
    }

    if (candidate.providerId === "webllm") {
      return dispatcher.webllm(
        createResolvedBrowserRuntimeInput(candidate, input),
        candidate.modelId,
      );
    }

    return dispatcher.openAiCompatible(candidate, createResolvedProviderInput(candidate, input));
  };
}

const executeResolvedGenerationCandidate = resolveProviderDispatcher<
  AiGenerateInput,
  AiGenerateResult
>({
  ollama: (input) => ollamaAiProvider.generate(input),
  webllm: (input, modelId) => generateWithWebLlmRuntime(input, modelId),
  openAiCompatible: (candidate, input) => generateWithOpenAiCompatibleProvider(candidate, input),
});

const executeResolvedTranslationCandidate = resolveProviderDispatcher<
  AiTranslateInput,
  AiTranslateResult
>({
  ollama: (input) => ollamaAiProvider.translate(input),
  webllm: (input, modelId) => translateWithWebLlmRuntime(input, modelId),
  openAiCompatible: (candidate, input) => translateWithOpenAiCompatibleProvider(candidate, input),
});

type GatewayExecutionCandidate = ResolvedAiExecutionConfig & {
  health?: AiProviderHealthSnapshot | null;
};

function createGatewayExecutionResult(
  fallbackModelId: string,
  result: { providerId: string; model?: string; text: string; raw?: unknown },
): AiGatewayExecutionResult {
  const modelId = result.model ?? fallbackModelId;

  return {
    providerId: result.providerId,
    modelRef: createAiModelRef(result.providerId, modelId),
    modelId,
    text: result.text,
    raw: result.raw,
  };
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
  settings?: ExtensionSettings;
  forceCatalogRefresh?: boolean;
  excludeBackgroundHosts?: boolean;
}): Promise<AiGatewayCandidate[]> {
  const settings = options.settings ?? (await getSettings());
  const catalog = await getAiCatalogSnapshot(settings.ai, {
    forceRefresh: options.forceCatalogRefresh,
  });
  const providerIds =
    settings.ai.enabledProviders.length > 0
      ? normalizeProviderIds(settings.ai.enabledProviders)
      : normalizeProviderIds(Object.keys(catalog.providers));
  const modelRefs = normalizeAiModelRefs([
    ...(options.task === "structured-detection" ? [settings.ai.smallModel] : []),
    ...providerIds
      .map((providerId) => {
        const provider = catalog.providers[providerId];
        if (!provider) {
          return undefined;
        }

        return getProviderDefaultModel(providerId, provider, settings.ai);
      })
      .filter((modelRef): modelRef is AiModelRef => Boolean(modelRef)),
  ]);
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

    if (options.excludeBackgroundHosts && BACKGROUND_HOSTED_AI_PROVIDER_IDS.has(provider.id)) {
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

export async function resolveAiProviderExecutionConfig(
  input: AiResolvedProviderInput,
  options: {
    task?: "translation" | "structured-detection" | "general";
    settings?: ExtensionSettings;
    forceCatalogRefresh?: boolean;
  } = {},
): Promise<ResolvedAiExecutionConfig> {
  const settings = options.settings ?? (await getSettings());
  const task = options.task ?? "general";
  const modelRef = createAiModelRef(input.providerId, input.modelId);
  const catalog = await getAiCatalogSnapshot(settings.ai, {
    forceRefresh: options.forceCatalogRefresh,
  });
  const provider = catalog.providers[input.providerId];

  if (!provider) {
    return resolveSyntheticExecutionConfig(input, settings.ai, task);
  }

  const resolved = await resolveExecutionConfig(provider, settings.ai, modelRef, task);
  if (!resolved) {
    throw new Error(`Unable to resolve AI execution config for ${modelRef}.`);
  }

  return {
    ...resolved,
    modelRef,
    modelId: input.modelId,
    baseUrl: input.baseUrl ?? resolved.baseUrl,
    transport: input.transport,
  };
}

async function executeWithGatewayFallback<T>(
  candidates: GatewayExecutionCandidate[],
  retryCount: number,
  executeCandidate: (candidate: GatewayExecutionCandidate) => Promise<T>,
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

async function executeResolvedProviderWithRetry<T>(
  candidate: ResolvedAiExecutionConfig,
  retryCount: number,
  executeCandidate: (candidate: ResolvedAiExecutionConfig) => Promise<T>,
): Promise<T> {
  const health = await getFreshHealthSnapshot(candidate);
  if (health.status !== "ready") {
    throw new Error(
      health.error ?? `${candidate.providerLabel} is not ready for ${candidate.modelRef}.`,
    );
  }

  const attempts = Math.max(1, retryCount + 1);
  let lastError: unknown;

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

  throw lastError instanceof Error
    ? lastError
    : new Error("The resolved AI provider could not complete the request.");
}

export async function generateWithResolvedAiProvider(
  input: AiGenerateInput,
  resolvedConfig: ResolvedAiExecutionConfig,
  options: {
    retryCount?: number;
  } = {},
): Promise<AiGatewayExecutionResult> {
  const result = await executeResolvedProviderWithRetry(
    resolvedConfig,
    options.retryCount ?? 0,
    async (candidate) =>
      executeResolvedGenerationCandidate(candidate, {
        ...input,
        model: candidate.modelId,
      }),
  );

  return createGatewayExecutionResult(resolvedConfig.modelId, result);
}

export async function translateWithResolvedAiProvider(
  input: AiTranslateInput,
  resolvedConfig: ResolvedAiExecutionConfig,
  options: {
    retryCount?: number;
  } = {},
): Promise<AiGatewayExecutionResult> {
  const result = await executeResolvedProviderWithRetry(
    resolvedConfig,
    options.retryCount ?? 0,
    async (candidate) =>
      executeResolvedTranslationCandidate(candidate, {
        ...input,
        model: candidate.modelId,
      }),
  );

  return createGatewayExecutionResult(resolvedConfig.modelId, result);
}
