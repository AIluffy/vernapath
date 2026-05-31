import { getAiProviderCredentials } from "~/lib/domains/ai/credentials";
import { createAiModelRef, parseAiModelRef } from "~/lib/domains/ai/model-ref";
import {
  getFreshOpenAiOAuthCredential,
  OPENAI_CODEX_BASE_URL,
  shouldUseOpenAiOAuthCredential,
} from "~/lib/domains/ai/openai-oauth";
import type {
  AiCatalogProvider,
  AiModelRef,
  AiResolvedProviderInput,
  AiSettings,
  ResolvedAiExecutionConfig,
} from "~/lib/domains/ai/types";
import { dedupe } from "~/utils";

export function normalizeProviderIds(providerIds: readonly string[]): string[] {
  return dedupe(providerIds.filter(Boolean));
}

export function isProviderEnabled(providerId: string, settings: AiSettings): boolean {
  if (settings.disabledProviders.includes(providerId)) {
    return false;
  }

  if (settings.enabledProviders.length === 0) {
    return true;
  }

  return settings.enabledProviders.includes(providerId);
}

export function getProviderDefaultModel(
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

function mergeHeaders(
  ...headerSets: Array<Record<string, string> | undefined>
): Record<string, string> | undefined {
  const merged = Object.assign({}, ...headerSets.filter(Boolean));
  return Object.keys(merged).length > 0 ? merged : undefined;
}

export async function resolveExecutionConfig(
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
  const oauth = shouldUseOpenAiOAuthCredential(provider.id, credentials)
    ? await getFreshOpenAiOAuthCredential(credentials.oauth)
    : undefined;
  const baseUrl = oauth
    ? OPENAI_CODEX_BASE_URL
    : (providerOverride?.options?.baseUrl ??
      customProvider?.options?.baseUrl ??
      customProvider?.baseUrl ??
      providerOverride?.apiUrl ??
      provider.apiUrl);
  const headers = mergeHeaders(
    customProvider?.headers,
    customProvider?.options?.defaultHeaders,
    providerOverride?.options?.defaultHeaders,
    credentials?.headers,
    !oauth && credentials?.apiKey ? { Authorization: `Bearer ${credentials.apiKey}` } : undefined,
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
    healthcheckPath: oauth
      ? "/codex/responses"
      : (providerOverride?.options?.healthcheckPath ??
        customProvider?.options?.healthcheckPath ??
        "/models"),
    loadPolicy: providerOverride?.options?.loadPolicy ?? customProvider?.options?.loadPolicy,
    generation:
      task === "translation"
        ? modelOptions
        : {
            ...modelOptions,
          },
    auth: oauth
      ? {
          type: "openai-oauth",
          accessToken: oauth.accessToken,
          refreshToken: oauth.refreshToken,
          expiresAt: oauth.expiresAt,
          accountId: oauth.accountId,
        }
      : undefined,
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

export async function resolveSyntheticExecutionConfig(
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
  const oauth = shouldUseOpenAiOAuthCredential(input.providerId, credentials)
    ? await getFreshOpenAiOAuthCredential(credentials.oauth)
    : undefined;
  const baseUrl = oauth
    ? OPENAI_CODEX_BASE_URL
    : (input.baseUrl ??
      providerOverride?.options?.baseUrl ??
      customProvider?.options?.baseUrl ??
      customProvider?.baseUrl ??
      providerOverride?.apiUrl);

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
      !oauth && credentials?.apiKey ? { Authorization: `Bearer ${credentials.apiKey}` } : undefined,
    ),
    timeoutMs:
      providerOverride?.options?.timeoutMs ??
      customProvider?.options?.timeoutMs ??
      settings.timeoutMs,
    chunkTimeoutMs:
      providerOverride?.options?.chunkTimeoutMs ?? customProvider?.options?.chunkTimeoutMs,
    healthcheckPath: oauth
      ? "/codex/responses"
      : (providerOverride?.options?.healthcheckPath ??
        customProvider?.options?.healthcheckPath ??
        "/models"),
    loadPolicy: providerOverride?.options?.loadPolicy ?? customProvider?.options?.loadPolicy,
    generation:
      task === "translation"
        ? modelOptions
        : {
            ...modelOptions,
          },
    auth: oauth
      ? {
          type: "openai-oauth",
          accessToken: oauth.accessToken,
          refreshToken: oauth.refreshToken,
          expiresAt: oauth.expiresAt,
          accountId: oauth.accountId,
        }
      : undefined,
  };
}
