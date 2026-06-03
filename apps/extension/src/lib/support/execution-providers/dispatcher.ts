import { runOffscreenTask } from "~/lib/platform/browser/offscreen";
import type { OffscreenTaskPayload, OffscreenTaskResult } from "~/lib/platform/messaging/protocol";
import { sendExtensionProtocolMessage } from "~/lib/platform/messaging/core";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
} from "~/lib/domains/translation/settings-store";
import { getExecutionProviderById, hasExecutionCapability } from "./registry";
import { getExecutionProviderDefinition } from "./definitions";
import { createLogger } from "~/lib/support/shared/logger";
import type {
  ExecutionCapability,
  ExecutionDispatchResult,
  ExecutionProviderContext,
  ExecutionProviderId,
  ExecutionProviderTask,
  ExecutionProviderTaskResult,
} from "./types";

const logger = createLogger("execution-dispatcher");

type ProviderTaskPayload = Extract<OffscreenTaskPayload, { task: "execution.provider-task" }>;
type ProviderTaskResult = Extract<OffscreenTaskResult, { task: "execution.provider-task" }>;
type TranslateTaskPayload = Extract<OffscreenTaskPayload, { task: "execution.translate" }>;
type TranslateTaskResult = {
  task: "execution.translate";
  providerId: ExecutionProviderId;
  result: ExecutionDispatchResult;
};
type TranslateBatchTaskPayload = Extract<
  OffscreenTaskPayload,
  { task: "execution.translate-batch" }
>;
type TranslateBatchTaskResult = {
  task: "execution.translate-batch";
  providerId: ExecutionProviderId;
  result: ExecutionDispatchResult;
};
type ExecutionHostTaskPayload =
  | ProviderTaskPayload
  | TranslateTaskPayload
  | TranslateBatchTaskPayload;

function normalizeConfiguredValue(value?: string): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function normalizeDeclaredExecutionHost(
  value: unknown,
): ExecutionDispatchResult["executionHost"] | undefined {
  return value === "background" || value === "offscreen" ? value : undefined;
}

async function runBackgroundTask<TTaskResult extends OffscreenTaskResult>(
  payload: ProviderTaskPayload | TranslateTaskPayload | TranslateBatchTaskPayload,
): Promise<TTaskResult> {
  const response = await sendExtensionProtocolMessage({
    type: "offscreen.task",
    payload,
  });

  if (!response?.ok) {
    throw new Error(response?.error ?? "Background task failed");
  }

  return response.data as TTaskResult;
}

async function resolveExecutionContext(
  providerId: ExecutionProviderId,
  context: Partial<ExecutionProviderContext> = {},
): Promise<ExecutionProviderContext> {
  const settings = await getTranslationSettings();
  const providerSettings = getProviderSettingsEntry(settings, providerId);
  const extendedProviderSettings = providerSettings as typeof providerSettings & {
    apiKeyRef?: string;
    registryUrl?: string;
    region?: string;
    prompt?: string;
    loadPolicy?: ExecutionProviderContext["loadPolicy"];
  };

  return {
    ...context,
    transport: context.transport ?? providerSettings.transport,
    baseUrl:
      normalizeConfiguredValue(context.baseUrl) ??
      normalizeConfiguredValue(providerSettings.baseUrl),
    model:
      normalizeConfiguredValue(context.model) ?? normalizeConfiguredValue(providerSettings.model),
    prompt:
      normalizeConfiguredValue(context.prompt) ??
      normalizeConfiguredValue(extendedProviderSettings.prompt),
    contextWindow: context.contextWindow ?? providerSettings.contextWindow,
    apiKeyRef:
      normalizeConfiguredValue(context.apiKeyRef) ??
      normalizeConfiguredValue(extendedProviderSettings.apiKeyRef),
    region:
      normalizeConfiguredValue(context.region) ??
      normalizeConfiguredValue(extendedProviderSettings.region),
    registryUrl:
      normalizeConfiguredValue(context.registryUrl) ??
      normalizeConfiguredValue(extendedProviderSettings.registryUrl),
    loadPolicy: context.loadPolicy ?? extendedProviderSettings.loadPolicy,
    enabled: context.enabled ?? providerSettings.enabled,
  };
}

function resolveExecutionHost(
  providerId: ExecutionProviderId,
  providerMeta?: { capabilities?: Record<string, unknown> },
): ExecutionDispatchResult["executionHost"] {
  return (
    normalizeDeclaredExecutionHost(providerMeta?.capabilities?.executionHost) ??
    getExecutionProviderDefinition(providerId)?.defaultExecutionHost ??
    "background"
  );
}

function assertExecutionCapability(
  providerId: ExecutionProviderId,
  capability: ExecutionCapability,
) {
  const provider = getExecutionProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing execution provider ${providerId}`);
  }

  if (!hasExecutionCapability(provider, capability)) {
    throw new Error(`Execution provider ${providerId} does not support ${capability}.`);
  }

  return provider;
}

async function runTranslateLocally(
  providerId: ExecutionProviderId,
  text: string,
  sourceLanguage: string | undefined,
  targetLanguage: string,
  context: ExecutionProviderContext,
): Promise<ExecutionDispatchResult> {
  const provider = assertExecutionCapability(providerId, "translate-text");
  if (!provider.translate) {
    throw new Error(`Execution provider ${providerId} cannot translate text.`);
  }

  const translatedText = await provider.translate(
    {
      sourceLanguage,
      targetLanguage,
      text,
    },
    context,
  );

  return {
    texts: [translatedText],
    providerId,
    transport: context.transport ?? provider.meta.transport,
    executionHost: resolveExecutionHost(providerId, provider.meta),
    executionMode: "single",
    model: context.model,
    baseUrl: context.baseUrl,
    registryUrl: context.registryUrl,
  };
}

async function runTranslateBatchLocally(
  providerId: ExecutionProviderId,
  texts: string[],
  sourceLanguage: string | undefined,
  targetLanguage: string,
  context: ExecutionProviderContext,
): Promise<ExecutionDispatchResult> {
  const provider = assertExecutionCapability(providerId, "translate-batch");
  if (!provider.translateBatch) {
    throw new Error(`Execution provider ${providerId} does not implement translateBatch.`);
  }

  const translatedTexts = await provider.translateBatch(
    {
      sourceLanguage,
      targetLanguage,
      texts,
    },
    context,
  );

  return {
    texts: translatedTexts,
    providerId,
    transport: context.transport ?? provider.meta.transport,
    executionHost: resolveExecutionHost(providerId, provider.meta),
    executionMode: "provider-batch",
    model: context.model,
    baseUrl: context.baseUrl,
    registryUrl: context.registryUrl,
  };
}

async function dispatchProviderTaskToExecutionHost(
  executionHost: ExecutionDispatchResult["executionHost"],
  currentHost: ExecutionProviderContext["currentHost"],
  buildPayload: () => ProviderTaskPayload,
): Promise<ProviderTaskResult | null> {
  return dispatchToExecutionHost<ProviderTaskPayload, ProviderTaskResult>(
    executionHost,
    currentHost,
    buildPayload,
  );
}

async function dispatchTranslateTaskToExecutionHost(
  executionHost: ExecutionDispatchResult["executionHost"],
  currentHost: ExecutionProviderContext["currentHost"],
  buildPayload: () => TranslateTaskPayload,
): Promise<TranslateTaskResult | null> {
  return dispatchToExecutionHost<TranslateTaskPayload, TranslateTaskResult>(
    executionHost,
    currentHost,
    buildPayload,
  );
}

async function dispatchTranslateBatchTaskToExecutionHost(
  executionHost: ExecutionDispatchResult["executionHost"],
  currentHost: ExecutionProviderContext["currentHost"],
  buildPayload: () => TranslateBatchTaskPayload,
): Promise<TranslateBatchTaskResult | null> {
  return dispatchToExecutionHost<TranslateBatchTaskPayload, TranslateBatchTaskResult>(
    executionHost,
    currentHost,
    buildPayload,
  );
}

async function dispatchToExecutionHost<
  TPayload extends ExecutionHostTaskPayload,
  TResult extends OffscreenTaskResult,
>(
  executionHost: ExecutionDispatchResult["executionHost"],
  currentHost: ExecutionProviderContext["currentHost"],
  buildPayload: () => TPayload,
): Promise<TResult | null> {
  if (executionHost === "background" && currentHost !== "background") {
    return runBackgroundTask<TResult>(buildPayload());
  }

  if (executionHost === "offscreen" && currentHost !== "offscreen") {
    const payload = buildPayload();
    return currentHost === "background"
      ? ((await runOffscreenTask(payload)) as TResult)
      : await runBackgroundTask<TResult>(payload);
  }

  return null;
}

export async function dispatchExecutionProviderTask(
  task: ExecutionProviderTask,
  providerId: ExecutionProviderId,
  context: Partial<ExecutionProviderContext> = {},
): Promise<ExecutionProviderTaskResult> {
  const provider = getExecutionProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing execution provider ${providerId}`);
  }

  const resolvedContext = await resolveExecutionContext(providerId, context);
  const executionHost = resolveExecutionHost(providerId, provider.meta);

  const delegatedResult = await dispatchProviderTaskToExecutionHost(
    executionHost,
    resolvedContext.currentHost,
    () => ({
      task: "execution.provider-task",
      providerId,
      providerTask: task,
      providerContext: resolvedContext,
    }),
  );

  if (delegatedResult) {
    if (delegatedResult.task !== "execution.provider-task") {
      throw new Error(`Unexpected offscreen task response for ${task}.`);
    }

    return {
      providerId,
      status: delegatedResult.status,
      executionHost,
      model: resolvedContext.model,
      baseUrl: resolvedContext.baseUrl,
      registryUrl: resolvedContext.registryUrl,
    };
  }

  let status = await provider.getStatus(resolvedContext);
  if (task === "provider.initialize") {
    status = (await provider.initialize?.(resolvedContext)) ?? status;
  } else if (task === "provider.warmup") {
    status = (await provider.warmup?.(resolvedContext)) ?? status;
  }

  return {
    providerId,
    status,
    executionHost,
    model: resolvedContext.model,
    baseUrl: resolvedContext.baseUrl,
    registryUrl: resolvedContext.registryUrl,
  };
}

export async function dispatchExecutionTranslate(
  input: {
    providerId: ExecutionProviderId;
    sourceLanguage?: string;
    targetLanguage: string;
    text: string;
  },
  context: Partial<ExecutionProviderContext> = {},
): Promise<ExecutionDispatchResult> {
  const resolvedContext = await resolveExecutionContext(input.providerId, context);
  const provider = assertExecutionCapability(input.providerId, "translate-text");
  const executionHost = resolveExecutionHost(input.providerId, provider.meta);

  logger.info("Translation execution dispatch", {
    providerId: input.providerId,
    executionHost,
    currentHost: resolvedContext.currentHost ?? "content-script",
    targetLanguage: input.targetLanguage,
    textLength: input.text.length,
  });

  const delegatedResult = await dispatchTranslateTaskToExecutionHost(
    executionHost,
    resolvedContext.currentHost,
    () => ({
      task: "execution.translate",
      providerId: input.providerId,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      text: input.text,
      providerContext: resolvedContext,
    }),
  );

  if (delegatedResult) {
    if (delegatedResult.task !== "execution.translate") {
      throw new Error(`Unexpected offscreen translate response for ${input.providerId}.`);
    }

    logger.info("Translation delegated to host", {
      providerId: input.providerId,
      executionHost,
    });
    return delegatedResult.result;
  }

  logger.info("Translation running locally", {
    providerId: input.providerId,
    executionHost,
  });
  return runTranslateLocally(
    input.providerId,
    input.text,
    input.sourceLanguage,
    input.targetLanguage,
    resolvedContext,
  );
}

export async function dispatchExecutionTranslateBatch(
  input: {
    providerId: ExecutionProviderId;
    sourceLanguage?: string;
    targetLanguage: string;
    texts: string[];
  },
  context: Partial<ExecutionProviderContext> = {},
): Promise<ExecutionDispatchResult> {
  const resolvedContext = await resolveExecutionContext(input.providerId, context);
  const provider = assertExecutionCapability(input.providerId, "translate-batch");
  const executionHost = resolveExecutionHost(input.providerId, provider.meta);

  const delegatedResult = await dispatchTranslateBatchTaskToExecutionHost(
    executionHost,
    resolvedContext.currentHost,
    () => ({
      task: "execution.translate-batch",
      providerId: input.providerId,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      texts: input.texts,
      providerContext: resolvedContext,
    }),
  );

  if (delegatedResult) {
    if (delegatedResult.task !== "execution.translate-batch") {
      throw new Error(`Unexpected offscreen batch response for ${input.providerId}.`);
    }

    return delegatedResult.result;
  }

  return runTranslateBatchLocally(
    input.providerId,
    input.texts,
    input.sourceLanguage,
    input.targetLanguage,
    resolvedContext,
  );
}
