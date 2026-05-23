import { getAiCatalogSnapshot } from "~/lib/domains/ai/catalog";
import {
  getProviderDefaultModel,
  isProviderEnabled,
  normalizeProviderIds,
  resolveExecutionConfig,
  resolveSyntheticExecutionConfig,
} from "~/lib/domains/ai/execution-config";
import { isRetryableError, withTimeout } from "~/lib/domains/ai/execution-timeout";
import {
  createAiModelRef,
  normalizeAiModelRefs,
  parseAiModelRef,
} from "~/lib/domains/ai/model-ref";
import {
  generateWithOpenAiCompatibleProvider,
  translateWithOpenAiCompatibleProvider,
} from "~/lib/domains/ai/openai-compatible";
import { getFreshHealthSnapshot } from "~/lib/domains/ai/provider-health";
import { ollamaAiProvider } from "~/lib/domains/ai/providers/ollama";
import {
  generateWithWebLlmRuntime,
  translateWithWebLlmRuntime,
} from "~/lib/domains/ai/runtime/webllm-runtime";
import type {
  AiGatewayCandidate,
  AiGatewayExecutionResult,
  AiGenerateInput,
  AiGenerateResult,
  AiModelRef,
  AiProviderHealthSnapshot,
  AiResolvedProviderInput,
  AiTranslateInput,
  AiTranslateResult,
  ResolvedAiExecutionConfig,
} from "~/lib/domains/ai/types";
import { getSettings, type ExtensionSettings } from "~/lib/platform/storage/settings";

export { refreshAiGatewayProviderHealth } from "~/lib/domains/ai/provider-health";

const BACKGROUND_HOSTED_AI_PROVIDER_IDS = new Set(["gateway", "lmstudio", "ollama"]);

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
