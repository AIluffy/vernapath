import {
  dedupeAiProviderIds,
  DEFAULT_AI_PROVIDER_PRIORITY,
  getConfiguredAiProviderOrder,
} from "~/lib/ai/capabilities";
import { toAiStateFromExecutionStatus } from "~/lib/ai/dispatcher";
import type { AiProvider, AiProviderId, AiProviderState } from "~/lib/ai/types";
import {
  dispatchExecutionProviderTask,
  dispatchExecutionTranslate,
} from "~/lib/execution-providers/dispatcher";
import {
  getExecutionProviderById,
  listExecutionProvidersByCapability,
} from "~/lib/execution-providers/registry";
import type { ExecutionProviderId } from "~/lib/execution-providers/types";

function toAiProvider(providerId: AiProviderId): AiProvider | null {
  const provider = getExecutionProviderById(providerId as ExecutionProviderId);
  if (!provider) {
    return null;
  }

  return {
    id: providerId,
    async isAvailable() {
      const status = await dispatchExecutionProviderTask(
        "provider.get-status",
        providerId as ExecutionProviderId,
      );
      return status.status.available;
    },
    async getStatus(input) {
      const status = await dispatchExecutionProviderTask(
        "provider.get-status",
        providerId as ExecutionProviderId,
        {
          model: input?.model,
          baseUrl: input?.baseUrl,
          transport: input?.transport,
          currentHost: input?.currentHost,
        },
      );
      return toAiStateFromExecutionStatus(providerId, status.status, {
        model: status.model,
      });
    },
    async ensureReady(input) {
      const status = await dispatchExecutionProviderTask(
        "provider.initialize",
        providerId as ExecutionProviderId,
        {
          model: input?.model,
          baseUrl: input?.baseUrl,
          transport: input?.transport,
          currentHost: input?.currentHost,
        },
      );
      if (!status.status.available) {
        throw new Error(status.status.detail);
      }
    },
    async runTask(input) {
      const status = await dispatchExecutionProviderTask(
        input.task,
        providerId as ExecutionProviderId,
        {
          model: input.model,
          baseUrl: input.baseUrl,
          transport: input.transport,
          currentHost: input.currentHost,
        },
      );
      return toAiStateFromExecutionStatus(providerId, status.status, {
        model: status.model,
      });
    },
    async generate(input) {
      if (!provider.generate) {
        throw new Error(`Execution provider ${providerId} does not support generate().`);
      }

      return provider.generate(input, {
        model: input.model,
        baseUrl: input.baseUrl,
        transport: input.transport,
        currentHost: input.currentHost,
      });
    },
    async translate(input) {
      const result = await dispatchExecutionTranslate(
        {
          providerId: providerId as ExecutionProviderId,
          sourceLanguage: input.sourceLang,
          targetLanguage: input.targetLang,
          text: input.text,
        },
        {
          model: input.model,
          baseUrl: input.baseUrl,
          transport: input.transport,
          currentHost: input.currentHost,
        },
      );

      return {
        text: result.texts[0] ?? input.text,
        providerId,
        model: result.model,
      };
    },
  };
}

export function registerAiProvider(_provider: AiProvider): void {
  // AI providers now derive from the execution provider fact source.
}

export function getAiProviderById(providerId: AiProviderId): AiProvider | null {
  return toAiProvider(providerId);
}

export function getRegisteredAiProviders(): AiProvider[] {
  return listExecutionProvidersByCapability("generate-text")
    .map((provider) => toAiProvider(provider.id as AiProviderId))
    .filter((provider): provider is AiProvider => provider !== null);
}

export async function getAiProviderStates(
  preferredProviderIds: readonly string[] = DEFAULT_AI_PROVIDER_PRIORITY,
): Promise<AiProviderState[]> {
  const orderedProviderIds = getConfiguredAiProviderOrder(preferredProviderIds);

  return Promise.all(
    orderedProviderIds
      .map((providerId) => getAiProviderById(providerId))
      .filter((provider): provider is AiProvider => provider !== null)
      .map((provider) => provider.getStatus()),
  );
}

export async function getBestAvailableAiProvider(
  preferredProviderIds: readonly AiProviderId[] = DEFAULT_AI_PROVIDER_PRIORITY,
): Promise<AiProvider | null> {
  const orderedProviderIds = dedupeAiProviderIds([
    ...preferredProviderIds,
    ...DEFAULT_AI_PROVIDER_PRIORITY,
  ]);

  for (const providerId of orderedProviderIds) {
    const provider = getAiProviderById(providerId);
    if (!provider) {
      continue;
    }

    const state = await provider.getStatus();
    if (state.available) {
      return provider;
    }
  }

  return null;
}
