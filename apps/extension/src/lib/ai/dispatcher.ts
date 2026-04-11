import { getAiProviderById } from "~/lib/ai/registry";
import {
  generateWithWebLlmHost,
  getWebLlmHostState,
  initializeWebLlmHost,
  warmupWebLlmHost,
} from "~/lib/ai/runtime/webllm-offscreen-host";
import { getWebLlmRuntimeMessage } from "~/lib/ai/runtime/webllm-runtime";
import { getSettings } from "~/lib/storage/settings";
import type {
  TranslationBatchExecutionRequest,
  TranslationExecutionHost,
  TranslationExecutionProviderRef,
  TranslationExecutionRequest,
  TranslationExecutionResult,
  TranslationTransport,
} from "../../../../../packages/translation-runtime/src/index.js";
import type {
  AiDispatcherOptions,
  AiProviderId,
  AiProviderState,
  AiProviderTaskRequest,
  AiProviderTaskResult,
  AiTranslationBatchDispatchRequest,
  AiTranslationBatchDispatchResult,
  AiTranslationDispatchRequest,
  AiTranslationDispatchResult,
  StoredWebLlmRuntimeState,
} from "~/lib/ai/types";

const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_OLLAMA_MODEL = "llama3.2:3b";
const WEBLLM_TRANSLATION_GENERATION_CONFIG = {
  kind: "translation",
  temperature: 0,
  maxTokens: 256,
} as const;

const AI_PROVIDER_TRANSPORT: Record<AiProviderId, TranslationTransport> = {
  ollama: "http-api",
  webllm: "browser-direct",
  mock: "local-runtime",
};

const AI_PROVIDER_HOST: Record<AiProviderId, TranslationExecutionHost> = {
  ollama: "background",
  webllm: "offscreen",
  mock: "background",
};

function toWebLlmAiProviderState(state: StoredWebLlmRuntimeState): AiProviderState {
  return {
    id: "webllm",
    status: state.state,
    available: state.state === "ready",
    message: getWebLlmRuntimeMessage(state),
    modelId: state.model,
    updatedAt: Date.now(),
  };
}

async function resolveExecutionProviderRef(
  providerId: AiProviderId,
  input: {
    model?: string;
    baseUrl?: string;
    transport?: TranslationTransport;
  } = {},
  options: AiDispatcherOptions = {},
): Promise<TranslationExecutionProviderRef> {
  const settings = await getSettings();

  return {
    providerId,
    transport: input.transport ?? AI_PROVIDER_TRANSPORT[providerId],
    host: options.currentHost ?? AI_PROVIDER_HOST[providerId],
    model:
      input.model ??
      (providerId === "ollama"
        ? settings.preferredOllamaModel || DEFAULT_OLLAMA_MODEL
        : providerId === "webllm"
          ? settings.preferredWebllmModel
          : undefined),
    baseUrl:
      input.baseUrl ??
      (providerId === "ollama" ? settings.ollamaBaseUrl || DEFAULT_OLLAMA_BASE_URL : undefined),
  };
}

function toExecutionRequest(
  provider: TranslationExecutionProviderRef,
  input: AiTranslationDispatchRequest,
): TranslationExecutionRequest {
  return {
    provider,
    sourceLanguage: input.sourceLang,
    targetLanguage: input.targetLang,
    text: input.text,
  };
}

function toBatchExecutionRequest(
  provider: TranslationExecutionProviderRef,
  input: AiTranslationBatchDispatchRequest,
): TranslationBatchExecutionRequest {
  return {
    provider,
    sourceLanguage: input.sourceLang,
    targetLanguage: input.targetLang,
    texts: input.texts,
  };
}

async function translateWithWebLlmHost(
  request: TranslationExecutionRequest,
): Promise<TranslationExecutionResult> {
  const generated = await generateWithWebLlmHost(
    {
      system: "Translate the provided text and return only the translated result.",
      prompt: [
        `Target language: ${request.targetLanguage}`,
        request.sourceLanguage ? `Source language: ${request.sourceLanguage}` : undefined,
        request.text,
      ]
        .filter(Boolean)
        .join("\n"),
      model: request.provider.model,
      generation: WEBLLM_TRANSLATION_GENERATION_CONFIG,
    },
    request.provider.model,
  );

  const text = generated.text.trim();
  if (!text) {
    throw new Error("WebLLM returned an empty translation result.");
  }

  return {
    provider: {
      ...request.provider,
      model: generated.model ?? request.provider.model,
    },
    text,
  };
}

export async function dispatchAiTranslate(
  input: AiTranslationDispatchRequest,
  options: AiDispatcherOptions = {},
): Promise<AiTranslationDispatchResult> {
  const provider = await resolveExecutionProviderRef(input.providerId, input, options);
  const request = toExecutionRequest(provider, input);

  if (request.provider.host === "offscreen") {
    const result = await translateWithWebLlmHost(request);
    return {
      text: result.text,
      providerId: input.providerId,
      model: result.provider.model,
      execution: result.provider,
    };
  }

  const aiProvider = getAiProviderById(input.providerId);
  if (!aiProvider) {
    throw new Error(`Missing AI provider ${input.providerId}`);
  }

  await aiProvider.ensureReady?.();
  const result = await aiProvider.translate({
    sourceLang: request.sourceLanguage,
    targetLang: request.targetLanguage,
    text: request.text,
    model: request.provider.model,
  });

  return {
    ...result,
    execution: {
      ...request.provider,
      model: result.model ?? request.provider.model,
    },
  };
}

export async function dispatchAiTranslateBatch(
  input: AiTranslationBatchDispatchRequest,
  options: AiDispatcherOptions = {},
): Promise<AiTranslationBatchDispatchResult> {
  const request = toBatchExecutionRequest(
    await resolveExecutionProviderRef(input.providerId, input, options),
    input,
  );

  const texts = await Promise.all(
    request.texts.map((text) =>
      dispatchAiTranslate(
        {
          providerId: input.providerId,
          sourceLang: request.sourceLanguage,
          targetLang: request.targetLanguage,
          text,
          model: request.provider.model,
          baseUrl: request.provider.baseUrl,
          transport: request.provider.transport,
        },
        options,
      ).then((result) => result.text),
    ),
  );

  return {
    providerId: input.providerId,
    model: request.provider.model,
    texts,
    execution: request.provider,
  };
}

export async function dispatchAiProviderTask(
  input: AiProviderTaskRequest,
  options: AiDispatcherOptions = {},
): Promise<AiProviderTaskResult> {
  const execution = await resolveExecutionProviderRef(input.providerId, input, options);

  if (execution.host === "offscreen") {
    const state =
      input.task === "provider.get-status"
        ? await getWebLlmHostState(execution.model)
        : input.task === "provider.initialize"
          ? await initializeWebLlmHost(execution.model)
          : await warmupWebLlmHost(execution.model);

    return {
      providerId: input.providerId,
      state: toWebLlmAiProviderState(state),
      execution: {
        ...execution,
        model: state.model || execution.model,
      },
    };
  }

  const aiProvider = getAiProviderById(input.providerId);
  if (!aiProvider) {
    throw new Error(`Missing AI provider ${input.providerId}`);
  }

  if (input.task !== "provider.get-status") {
    await aiProvider.ensureReady?.();
  }

  const state = await aiProvider.getStatus();
  return {
    providerId: input.providerId,
    state,
    execution: {
      ...execution,
      model: state.modelId ?? execution.model,
    },
  };
}
