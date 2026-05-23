import {
  generateWithOpenAiCompatibleProvider,
  translateWithOpenAiCompatibleProvider,
} from "~/lib/domains/ai/openai-compatible";
import { ollamaAiProvider } from "~/lib/domains/ai/providers/ollama";
import {
  generateWithWebLlmRuntime,
  translateWithWebLlmRuntime,
} from "~/lib/domains/ai/runtime/webllm-runtime";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiTranslateInput,
  AiTranslateResult,
  ResolvedAiExecutionConfig,
} from "~/lib/domains/ai/types";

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

export const executeResolvedGenerationCandidate = resolveProviderDispatcher<
  AiGenerateInput,
  AiGenerateResult
>({
  ollama: (input) => ollamaAiProvider.generate(input),
  webllm: (input, modelId) => generateWithWebLlmRuntime(input, modelId),
  openAiCompatible: (candidate, input) => generateWithOpenAiCompatibleProvider(candidate, input),
});

export const executeResolvedTranslationCandidate = resolveProviderDispatcher<
  AiTranslateInput,
  AiTranslateResult
>({
  ollama: (input) => ollamaAiProvider.translate(input),
  webllm: (input, modelId) => translateWithWebLlmRuntime(input, modelId),
  openAiCompatible: (candidate, input) => translateWithOpenAiCompatibleProvider(candidate, input),
});
