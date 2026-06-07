import type { AiProvider } from "~/lib/domains/ai/types";
import type { ExecutionProvider, ExecutionProviderContext } from "./types";
import { toExecutionProviderStatusFromAiState } from "./ai-status";
import { getExecutionProviderDefinition } from "./definitions";

type AiProviderSource = AiProvider;

function requireAiExecutionDefinition(providerId: string) {
  const definition = getExecutionProviderDefinition(providerId);
  if (!definition) {
    throw new Error(`Missing execution provider definition for ${providerId}.`);
  }

  return definition;
}

function createAiExecutionContext(context?: ExecutionProviderContext) {
  return {
    model: context?.model,
    baseUrl: context?.baseUrl,
    contextWindow: context?.contextWindow,
    transport: context?.transport,
    currentHost: context?.currentHost,
  };
}

export function createAiProviderExecutionAdapter(
  providerId: string,
  loadProvider: () => Promise<AiProviderSource>,
): ExecutionProvider {
  const definition = requireAiExecutionDefinition(providerId);

  return {
    id: definition.id,
    kind: definition.kind,
    meta: definition.meta,
    executionCapabilities: definition.executionCapabilities,
    async getStatus(context) {
      const provider = await loadProvider();
      return toExecutionProviderStatusFromAiState(
        await provider.getStatus(createAiExecutionContext(context)),
      );
    },
    async initialize(context) {
      const provider = await loadProvider();
      if (provider.runTask) {
        return toExecutionProviderStatusFromAiState(
          await provider.runTask({
            task: "provider.initialize",
            ...createAiExecutionContext(context),
          }),
        );
      }

      await provider.ensureReady?.(createAiExecutionContext(context));
      return this.getStatus(context);
    },
    async warmup(context) {
      const provider = await loadProvider();
      if (provider.runTask) {
        return toExecutionProviderStatusFromAiState(
          await provider.runTask({
            task: "provider.warmup",
            ...createAiExecutionContext(context),
          }),
        );
      }

      await provider.ensureReady?.(createAiExecutionContext(context));
      return this.getStatus(context);
    },
    async supportsPair() {
      return {
        supported: true,
        reason: `${definition.meta.label} is treated as broadly capable when the provider is ready.`,
      };
    },
    async translate(request, context) {
      const provider = await loadProvider();
      const result = await provider.translate({
        sourceLang: request.sourceLanguage,
        targetLang: request.targetLanguage,
        text: request.text,
        model: context?.model,
        prompt: context?.prompt,
        baseUrl: context?.baseUrl,
        contextWindow: context?.contextWindow,
        transport: context?.transport,
        currentHost: context?.currentHost,
        timeoutMs: context?.timeoutMs,
      });

      return result.text;
    },
    translateBatch: definition.executionCapabilities.includes("translate-batch")
      ? async (request, context) => {
          const provider = await loadProvider();
          if (!provider.translateBatch) {
            throw new Error(`${definition.meta.label} does not implement batch translation.`);
          }

          const result = await provider.translateBatch({
            sourceLang: request.sourceLanguage,
            targetLang: request.targetLanguage,
            texts: request.texts,
            model: context?.model,
            prompt: context?.prompt,
            baseUrl: context?.baseUrl,
            contextWindow: context?.contextWindow,
            transport: context?.transport,
            currentHost: context?.currentHost,
            timeoutMs: context?.timeoutMs,
          });

          return result.texts;
        }
      : undefined,
    async generate(input, context) {
      const provider = await loadProvider();
      return provider.generate({
        ...input,
        model: input.model ?? context?.model,
        baseUrl: input.baseUrl ?? context?.baseUrl,
        contextWindow: input.contextWindow ?? context?.contextWindow,
        transport: input.transport ?? context?.transport,
        currentHost: input.currentHost ?? context?.currentHost,
        timeoutMs: input.timeoutMs ?? context?.timeoutMs,
      });
    },
  };
}
