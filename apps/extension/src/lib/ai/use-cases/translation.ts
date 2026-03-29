import {
  DEFAULT_AI_PROVIDER_PRIORITY,
  dedupeAiProviderIds,
  getConfiguredAiProviderOrder,
} from "~/lib/ai/capabilities";
import { getDefaultAiFacade } from "~/lib/ai/facade";
import type { AiProviderId, AiTranslateInput, AiTranslateResult } from "~/lib/ai/types";
import { getSettings } from "~/lib/storage/settings";

export async function translateWithAiUseCase(
  input: AiTranslateInput,
  options?: {
    preferredProviderIds?: AiProviderId[];
    allowFallback?: boolean;
  },
): Promise<AiTranslateResult> {
  const facade = getDefaultAiFacade();
  const settings = await getSettings();
  const preferredProviderIds = dedupeAiProviderIds(
    options?.preferredProviderIds?.length
      ? options.preferredProviderIds
      : getConfiguredAiProviderOrder(settings.providerPriorityOrder),
  );

  const primaryProvider = await facade.getBestAvailableProvider(preferredProviderIds);
  if (primaryProvider) {
    try {
      if (primaryProvider.ensureReady) {
        await primaryProvider.ensureReady();
      }

      return await primaryProvider.translate(input);
    } catch {
      if (options?.allowFallback === false) {
        throw new Error(`Primary provider ${primaryProvider.id} failed to translate the request.`);
      }

      const fallbackProvider = await facade.getBestAvailableProvider(
        DEFAULT_AI_PROVIDER_PRIORITY.filter((providerId) => providerId !== primaryProvider.id),
      );
      if (fallbackProvider) {
        if (fallbackProvider.ensureReady) {
          await fallbackProvider.ensureReady();
        }

        return fallbackProvider.translate(input);
      }
    }
  }

  return facade.translate(input);
}
