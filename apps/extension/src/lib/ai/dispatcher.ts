import {
  dispatchExecutionProviderTask,
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "../execution-providers/dispatcher";
import type {
  ExecutionProviderStatus,
  ExecutionProviderId,
  ExecutionProviderTaskResult,
} from "../execution-providers/types";
import type {
  AiDispatcherOptions,
  AiProviderState,
  AiProviderTaskRequest,
  AiProviderTaskResult,
  AiTranslationBatchDispatchRequest,
  AiTranslationBatchDispatchResult,
  AiTranslationDispatchRequest,
  AiTranslationDispatchResult,
} from "~/lib/ai/types";
import type {
  TranslationExecutionHost,
  TranslationExecutionProviderRef,
} from "~/lib/translation-runtime/index.js";

function toTranslationExecutionHost(
  executionHost: "content" | "background" | "offscreen",
): TranslationExecutionHost {
  return executionHost === "offscreen" ? "offscreen" : "background";
}

function toExecutionRef(
  providerId: AiTranslationDispatchRequest["providerId"],
  result: {
    transport: TranslationExecutionProviderRef["transport"];
    executionHost: "content" | "background" | "offscreen";
    model?: string;
    baseUrl?: string;
  },
): TranslationExecutionProviderRef {
  return {
    providerId,
    transport: result.transport,
    host: toTranslationExecutionHost(result.executionHost),
    model: result.model,
    baseUrl: result.baseUrl,
  };
}

function toAiProviderState(
  providerId: AiProviderTaskRequest["providerId"],
  result: ExecutionProviderTaskResult,
): AiProviderState {
  return {
    id: providerId,
    status: result.status.state,
    available: result.status.available,
    message: result.status.detail,
    modelId: result.model,
    updatedAt: Date.parse(result.status.checkedAt) || Date.now(),
  };
}

function createExecutionContext(
  input: {
    model?: string;
    baseUrl?: string;
    transport?: TranslationExecutionProviderRef["transport"];
    registryUrl?: string;
  },
  options: AiDispatcherOptions = {},
) {
  return {
    model: input.model,
    baseUrl: input.baseUrl,
    transport: input.transport,
    registryUrl: input.registryUrl,
    currentHost: options.currentHost,
  } as const;
}

export async function dispatchAiTranslate(
  input: AiTranslationDispatchRequest,
  options: AiDispatcherOptions = {},
): Promise<AiTranslationDispatchResult> {
  const result = await dispatchExecutionTranslate(
    {
      providerId: input.providerId as ExecutionProviderId,
      sourceLanguage: input.sourceLang,
      targetLanguage: input.targetLang,
      text: input.text,
    },
    createExecutionContext(input, options),
  );

  return {
    text: result.texts[0] ?? input.text,
    providerId: input.providerId,
    model: result.model,
    execution: toExecutionRef(input.providerId, result),
  };
}

export async function dispatchAiTranslateBatch(
  input: AiTranslationBatchDispatchRequest,
  options: AiDispatcherOptions = {},
): Promise<AiTranslationBatchDispatchResult> {
  const result = await dispatchExecutionTranslateBatch(
    {
      providerId: input.providerId as ExecutionProviderId,
      sourceLanguage: input.sourceLang,
      targetLanguage: input.targetLang,
      texts: input.texts,
    },
    createExecutionContext(input, options),
  );

  return {
    providerId: input.providerId,
    model: result.model,
    texts: result.texts,
    execution: toExecutionRef(input.providerId, result),
  };
}

export async function dispatchAiProviderTask(
  input: AiProviderTaskRequest,
  options: AiDispatcherOptions = {},
): Promise<AiProviderTaskResult> {
  const result = await dispatchExecutionProviderTask(
    input.task,
    input.providerId as ExecutionProviderId,
    createExecutionContext(input, options),
  );

  return {
    providerId: input.providerId,
    state: toAiProviderState(input.providerId, result),
    execution: toExecutionRef(input.providerId, {
      transport: result.status.transport,
      executionHost: result.executionHost,
      model: result.model,
      baseUrl: result.baseUrl,
    }),
  };
}

export function toAiStateFromExecutionStatus(
  providerId: AiProviderTaskRequest["providerId"],
  status: ExecutionProviderStatus,
  context: {
    model?: string;
  } = {},
): AiProviderState {
  return {
    id: providerId,
    status: status.state,
    available: status.available,
    message: status.detail,
    modelId: context.model,
    updatedAt: Date.parse(status.checkedAt) || Date.now(),
  };
}
