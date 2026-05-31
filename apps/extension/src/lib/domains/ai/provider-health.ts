import { getAiCatalogSnapshot } from "~/lib/domains/ai/catalog";
import { getAiProviderHealthSnapshot, setAiProviderHealthSnapshot } from "~/lib/domains/ai/health";
import { getProviderDefaultModel, resolveExecutionConfig } from "~/lib/domains/ai/execution-config";
import { inspectOllamaEndpoint } from "~/lib/domains/ai/providers/ollama";
import { fetchWithTimeout, probeHttpEndpoint } from "~/lib/domains/ai/runtime/healthcheck";
import { setStoredAiProviderState } from "~/lib/domains/ai/runtime/model-state";
import { getWebLlmProviderState } from "~/lib/domains/ai/runtime/webllm-runtime";
import type {
  AiProviderHealthSnapshot,
  AiSettings,
  ResolvedAiExecutionConfig,
} from "~/lib/domains/ai/types";
import { getAiSettings } from "~/lib/domains/ai/settings-store";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { dedupe } from "~/utils";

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
    const modelId = inspection.detectedModel ?? config.modelId;
    const ready = inspection.available && Boolean(modelId);
    const snapshot: AiProviderHealthSnapshot = {
      providerId: config.providerId,
      status: ready ? "ready" : "offline",
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      availableModels: inspection.models,
      error: ready ? undefined : inspection.message,
      resolvedBaseUrl: inspection.baseUrl,
      modelId,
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

  if (config.auth?.type === "openai-oauth") {
    const ready = Boolean(config.auth.accountId);
    return {
      providerId: config.providerId,
      status: ready ? "ready" : "offline",
      checkedAt: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      availableModels: [config.modelId],
      resolvedBaseUrl: config.baseUrl,
      error: ready
        ? undefined
        : "OpenAI OAuth token is stored, but the ChatGPT account id could not be extracted. Reconnect OpenAI OAuth.",
      modelId: config.modelId,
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
  } catch (error: unknown) {
    reportSuppressedError(
      "ai-provider-health",
      "Model discovery failed; probing endpoint.",
      error,
      {
        providerId: config.providerId,
        baseUrl: config.baseUrl,
      },
    );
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

export async function getFreshHealthSnapshot(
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
    settings?: AiSettings;
  } = {},
): Promise<AiProviderHealthSnapshot> {
  const settings = options.settings ?? (await getAiSettings());
  const catalog = await getAiCatalogSnapshot(settings);
  const provider = catalog.providers[providerId];
  if (!provider) {
    throw new Error(`Unknown AI provider ${providerId}.`);
  }

  const modelRef =
    getProviderDefaultModel(providerId, provider, settings) ??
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

  const resolved = await resolveExecutionConfig(provider, settings, modelRef, "general");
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
