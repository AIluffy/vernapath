import {
  DEFAULT_AI_PROVIDER_PRIORITY,
  dedupeAiProviderIds,
  getConfiguredAiProviderOrder,
} from "~/lib/ai/capabilities";
import { dispatchAiTranslate } from "~/lib/ai/dispatcher";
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
      return await dispatchAiTranslate({
        providerId: primaryProvider.id,
        sourceLang: input.sourceLang,
        targetLang: input.targetLang,
        text: input.text,
        model: input.model,
      });
    } catch {
      if (options?.allowFallback === false) {
        throw new Error(`Primary provider ${primaryProvider.id} failed to translate the request.`);
      }

      const fallbackProvider = await facade.getBestAvailableProvider(
        DEFAULT_AI_PROVIDER_PRIORITY.filter((providerId) => providerId !== primaryProvider.id),
      );
      if (fallbackProvider) {
        return dispatchAiTranslate({
          providerId: fallbackProvider.id,
          sourceLang: input.sourceLang,
          targetLang: input.targetLang,
          text: input.text,
          model: input.model,
        });
      }
    }
  }

  return facade.translate(input);
}
