import { DEFAULT_AI_PROVIDER_PRIORITY } from "~/lib/domains/ai/capabilities";
import { dispatchAiTranslate } from "~/lib/domains/ai/dispatcher";
import {
  getAiProviderStates,
  getBestAvailableAiProvider,
  getAiProviderById,
} from "~/lib/domains/ai/registry";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiProviderId,
  AiProviderState,
  AiTranslateInput,
  AiTranslateResult,
} from "~/lib/domains/ai/types";

export interface AiFacade {
  generate(input: AiGenerateInput): Promise<AiGenerateResult>;
  translate(input: AiTranslateInput): Promise<AiTranslateResult>;
  getProviderStates(): Promise<AiProviderState[]>;
  getBestAvailableProvider(preferred?: AiProviderId[]): Promise<AiProvider | null>;
}

async function runWithProviderFallback<T>(
  preferredProviderIds: readonly AiProviderId[],
  execute: (provider: AiProvider) => Promise<T>,
): Promise<T> {
  const orderedProviderIds = [...preferredProviderIds, ...DEFAULT_AI_PROVIDER_PRIORITY].filter(
    (providerId, index, collection) => collection.indexOf(providerId) === index,
  );
  let lastError: unknown;

  for (const providerId of orderedProviderIds) {
    const provider = getAiProviderById(providerId);
    if (!provider) {
      continue;
    }

    try {
      const state = await provider.getStatus();
      if (!state.available && provider.ensureReady) {
        await provider.ensureReady();
      }

      const readyState = await provider.getStatus();
      if (!readyState.available) {
        continue;
      }

      return await execute(provider);
    } catch (error: unknown) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("No AI provider could complete the request.");
}

function createAiFacade(): AiFacade {
  return {
    async generate(input) {
      return runWithProviderFallback(DEFAULT_AI_PROVIDER_PRIORITY, (provider) =>
        provider.generate(input),
      );
    },
    async translate(input) {
      return runWithProviderFallback(DEFAULT_AI_PROVIDER_PRIORITY, async (provider) => {
        const result = await dispatchAiTranslate({
          providerId: provider.id,
          sourceLang: input.sourceLang,
          targetLang: input.targetLang,
          text: input.text,
          model: input.model,
        });

        return {
          text: result.text,
          providerId: result.providerId,
          model: result.model,
        };
      });
    },
    async getProviderStates() {
      return getAiProviderStates();
    },
    async getBestAvailableProvider(preferred = DEFAULT_AI_PROVIDER_PRIORITY) {
      return getBestAvailableAiProvider(preferred);
    },
  };
}

const defaultAiFacade = createAiFacade();

export function getDefaultAiFacade(): AiFacade {
  return defaultAiFacade;
}
