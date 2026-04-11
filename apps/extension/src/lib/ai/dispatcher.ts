import { getAiProviderById } from "~/lib/ai/registry";
import { getSettings } from "~/lib/storage/settings";
import type {
  TranslationBatchExecutionRequest,
  TranslationExecutionHost,
  TranslationExecutionProviderRef,
  TranslationExecutionRequest,
  TranslationTransport,
} from "../../../../../packages/translation-runtime/src/index.js";
import type {
  AiDispatcherOptions,
  AiProviderId,
  AiProviderTaskRequest,
  AiProviderTaskResult,
  AiTranslationBatchDispatchRequest,
  AiTranslationBatchDispatchResult,
  AiTranslationDispatchRequest,
  AiTranslationDispatchResult,
} from "~/lib/ai/types";

const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_OLLAMA_MODEL = "llama3.2:3b";
const DEFAULT_LM_STUDIO_BASE_URL = "http://localhost:1234/v1";

const AI_PROVIDER_TRANSPORT: Record<AiProviderId, TranslationTransport> = {
  ollama: "http-api",
  webllm: "browser-direct",
  gateway: "http-api",
  lmstudio: "http-api",
  mock: "local-runtime",
};

const AI_PROVIDER_HOST: Record<AiProviderId, TranslationExecutionHost> = {
  ollama: "background",
  webllm: "offscreen",
  gateway: "background",
  lmstudio: "background",
  mock: "background",
};

function normalizeConfiguredValue(value?: string): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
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
  const providerSettings = settings.providerSettings?.[providerId];

  const modelFromSettings =
    providerId === "ollama"
      ? settings.preferredOllamaModel || DEFAULT_OLLAMA_MODEL
      : providerId === "webllm"
        ? settings.preferredWebllmModel
        : normalizeConfiguredValue(providerSettings?.model);
  const baseUrlFromSettings =
    providerId === "ollama"
      ? settings.ollamaBaseUrl || DEFAULT_OLLAMA_BASE_URL
      : providerId === "lmstudio"
        ? normalizeConfiguredValue(providerSettings?.baseUrl) ?? DEFAULT_LM_STUDIO_BASE_URL
        : normalizeConfiguredValue(providerSettings?.baseUrl);

  return {
    providerId,
    transport: input.transport ?? AI_PROVIDER_TRANSPORT[providerId],
    host: options.currentHost ?? AI_PROVIDER_HOST[providerId],
    model: normalizeConfiguredValue(input.model) ?? modelFromSettings,
    baseUrl: normalizeConfiguredValue(input.baseUrl) ?? baseUrlFromSettings,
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

export async function dispatchAiTranslate(
  input: AiTranslationDispatchRequest,
  options: AiDispatcherOptions = {},
): Promise<AiTranslationDispatchResult> {
  const provider = await resolveExecutionProviderRef(input.providerId, input, options);
  const request = toExecutionRequest(provider, input);

  const aiProvider = getAiProviderById(input.providerId);
  if (!aiProvider) {
    throw new Error(`Missing AI provider ${input.providerId}`);
  }

  await aiProvider.ensureReady?.({
    model: request.provider.model,
    baseUrl: request.provider.baseUrl,
    transport: request.provider.transport,
    currentHost: request.provider.host,
  });
  const result = await aiProvider.translate({
    sourceLang: request.sourceLanguage,
    targetLang: request.targetLanguage,
    text: request.text,
    model: request.provider.model,
    baseUrl: request.provider.baseUrl,
    transport: request.provider.transport,
    currentHost: request.provider.host,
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
  const aiProvider = getAiProviderById(input.providerId);
  if (!aiProvider) {
    throw new Error(`Missing AI provider ${input.providerId}`);
  }

  const providerInput = {
    task: input.task,
    model: execution.model,
    baseUrl: execution.baseUrl,
    transport: execution.transport,
    currentHost: execution.host,
  } as const;

  const state = aiProvider.runTask
    ? await aiProvider.runTask(providerInput)
    : input.task === "provider.get-status"
      ? await aiProvider.getStatus(providerInput)
      : (await aiProvider.ensureReady?.(providerInput), await aiProvider.getStatus(providerInput));

  return {
    providerId: input.providerId,
    state,
    execution: {
      ...execution,
      model: state.modelId ?? execution.model,
    },
  };
}
