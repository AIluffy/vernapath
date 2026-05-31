import { getAiCatalogSnapshot } from "~/lib/domains/ai/catalog";
import {
  getProviderDefaultModel,
  isProviderEnabled,
  normalizeProviderIds,
  resolveExecutionConfig,
  resolveSyntheticExecutionConfig,
} from "~/lib/domains/ai/execution-config";
import {
  createAiModelRef,
  normalizeAiModelRefs,
  parseAiModelRef,
} from "~/lib/domains/ai/model-ref";
import {
  executeResolvedGenerationCandidate,
  executeResolvedTranslationCandidate,
} from "~/lib/domains/ai/gateway-dispatcher";
import {
  createGatewayExecutionResult,
  executeResolvedProviderWithRetry,
  executeWithGatewayFallback,
} from "~/lib/domains/ai/gateway-execution";
import { getFreshHealthSnapshot } from "~/lib/domains/ai/provider-health";
import type {
  AiGatewayCandidate,
  AiGatewayExecutionResult,
  AiGenerateInput,
  AiSettings,
  AiModelRef,
  AiResolvedProviderInput,
  AiTranslateInput,
  ResolvedAiExecutionConfig,
} from "~/lib/domains/ai/types";
import { getAiSettings } from "~/lib/domains/ai/settings-store";

export { refreshAiGatewayProviderHealth } from "~/lib/domains/ai/provider-health";

const BACKGROUND_HOSTED_AI_PROVIDER_IDS = new Set(["gateway", "lmstudio", "ollama"]);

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
  settings?: AiSettings;
  forceCatalogRefresh?: boolean;
  excludeBackgroundHosts?: boolean;
}): Promise<AiGatewayCandidate[]> {
  const settings = options.settings ?? (await getAiSettings());
  const catalog = await getAiCatalogSnapshot(settings, {
    forceRefresh: options.forceCatalogRefresh,
  });
  const providerIds =
    settings.enabledProviders.length > 0
      ? normalizeProviderIds(settings.enabledProviders)
      : normalizeProviderIds(Object.keys(catalog.providers));
  const modelRefs = normalizeAiModelRefs([
    ...(options.task === "structured-detection" ? [settings.smallModel] : []),
    ...providerIds
      .map((providerId) => {
        const provider = catalog.providers[providerId];
        if (!provider) {
          return undefined;
        }

        return getProviderDefaultModel(providerId, provider, settings);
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
    if (!provider || !isProviderEnabled(provider.id, settings)) {
      continue;
    }

    if (options.excludeBackgroundHosts && BACKGROUND_HOSTED_AI_PROVIDER_IDS.has(provider.id)) {
      continue;
    }

    const resolved = await resolveExecutionConfig(provider, settings, modelRef, options.task);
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
    settings?: AiSettings;
    forceCatalogRefresh?: boolean;
  } = {},
): Promise<ResolvedAiExecutionConfig> {
  const settings = options.settings ?? (await getAiSettings());
  const task = options.task ?? "general";
  const modelRef = createAiModelRef(input.providerId, input.modelId);
  const catalog = await getAiCatalogSnapshot(settings, {
    forceRefresh: options.forceCatalogRefresh,
  });
  const provider = catalog.providers[input.providerId];

  if (!provider) {
    return resolveSyntheticExecutionConfig(input, settings, task);
  }

  const resolved = await resolveExecutionConfig(provider, settings, modelRef, task);
  if (!resolved) {
    throw new Error(`Unable to resolve AI execution config for ${modelRef}.`);
  }

  return {
    ...resolved,
    modelRef,
    modelId: input.modelId,
    baseUrl:
      resolved.auth?.type === "openai-oauth"
        ? resolved.baseUrl
        : (input.baseUrl ?? resolved.baseUrl),
    transport: input.transport,
  };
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
