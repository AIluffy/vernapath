import { runOffscreenTask } from "~/lib/platform/browser/offscreen";
import { getSettings, getProviderSettingsEntry } from "~/lib/platform/storage/settings";
import { getTranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
import { getExecutionProviderById, hasExecutionCapability } from "./registry";
import type {
  ExecutionCapability,
  ExecutionDispatchResult,
  ExecutionProviderContext,
  ExecutionProviderId,
  ExecutionProviderTask,
  ExecutionProviderTaskResult,
} from "./types";

function normalizeConfiguredValue(value?: string): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function normalizeDeclaredExecutionHost(
  value: unknown,
): ExecutionDispatchResult["executionHost"] | undefined {
  return value === "background" || value === "offscreen" ? value : undefined;
}

async function resolveExecutionContext(
  providerId: ExecutionProviderId,
  context: Partial<ExecutionProviderContext> = {},
): Promise<ExecutionProviderContext> {
  const settings = await getSettings();
  const providerSettings = getProviderSettingsEntry(settings, providerId);
  const extendedProviderSettings = providerSettings as typeof providerSettings & {
    apiKeyRef?: string;
    registryUrl?: string;
    region?: string;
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

export function resolveExecutionHost(
  providerId: ExecutionProviderId,
  providerMeta?: { capabilities?: Record<string, unknown> },
): ExecutionDispatchResult["executionHost"] {
  return (
    normalizeDeclaredExecutionHost(providerMeta?.capabilities?.executionHost) ??
    getTranslationProviderDefinition(providerId)?.defaultExecutionHost ??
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

  if (executionHost === "offscreen" && resolvedContext.currentHost !== "offscreen") {
    const result = await runOffscreenTask({
      task: "execution.provider-task",
      providerId,
      providerTask: task,
      providerContext: resolvedContext,
    });

    if (result.task !== "execution.provider-task") {
      throw new Error(`Unexpected offscreen task response for ${task}.`);
    }

    return {
      providerId,
      status: result.status,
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

  if (executionHost === "offscreen" && resolvedContext.currentHost !== "offscreen") {
    const result = await runOffscreenTask({
      task: "execution.translate",
      providerId: input.providerId,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      text: input.text,
      providerContext: resolvedContext,
    });

    if (result.task !== "execution.translate") {
      throw new Error(`Unexpected offscreen translate response for ${input.providerId}.`);
    }

    return result.result;
  }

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

  if (executionHost === "offscreen" && resolvedContext.currentHost !== "offscreen") {
    const result = await runOffscreenTask({
      task: "execution.translate-batch",
      providerId: input.providerId,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      texts: input.texts,
      providerContext: resolvedContext,
    });

    if (result.task !== "execution.translate-batch") {
      throw new Error(`Unexpected offscreen batch response for ${input.providerId}.`);
    }

    return result.result;
  }

  return runTranslateBatchLocally(
    input.providerId,
    input.texts,
    input.sourceLanguage,
    input.targetLanguage,
    resolvedContext,
  );
}
