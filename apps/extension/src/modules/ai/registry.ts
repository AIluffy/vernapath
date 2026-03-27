import {
  dedupeAiProviderIds,
  DEFAULT_AI_PROVIDER_PRIORITY,
  getConfiguredAiProviderOrder,
} from "~/modules/ai/capabilities";
import { mockAiProvider } from "~/modules/ai/providers/mock";
import { ollamaAiProvider } from "~/modules/ai/providers/ollama";
import { webLlmAiProvider } from "~/modules/ai/providers/webllm";
import type { AiProvider, AiProviderId, AiProviderState } from "~/modules/ai/types";

const providers = new Map<AiProviderId, AiProvider>();

export function registerAiProvider(provider: AiProvider): void {
  providers.set(provider.id, provider);
}

export function getAiProviderById(providerId: AiProviderId): AiProvider | null {
  return providers.get(providerId) ?? null;
}

export function getRegisteredAiProviders(): AiProvider[] {
  return Array.from(providers.values());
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

registerAiProvider(ollamaAiProvider);
registerAiProvider(webLlmAiProvider);
registerAiProvider(mockAiProvider);
