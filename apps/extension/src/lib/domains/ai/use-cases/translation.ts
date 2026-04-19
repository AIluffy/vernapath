import {
  resolveAiProviderExecutionConfig,
  translateWithResolvedAiProvider,
} from "~/lib/domains/ai/gateway";
import type { AiTranslateInput, AiTranslateResult } from "~/lib/domains/ai/types";
import { getSettings } from "~/lib/platform/storage/settings";
import { getFallbackProviderConfig } from "~/lib/domains/translation/selection";
import { isManagedAiTranslationProviderId } from "~/lib/domains/translation/providers/base";

export async function translateWithAiUseCase(input: AiTranslateInput): Promise<AiTranslateResult> {
  const settings = await getSettings();
  const providerId = settings.fallbackTranslation.selection.selectedProviderId;
  if (!isManagedAiTranslationProviderId(providerId)) {
    throw new Error(`Selected provider ${providerId} is not an AI translation provider.`);
  }

  const providerConfig = getFallbackProviderConfig(settings.fallbackTranslation, providerId);
  if (!providerConfig.model) {
    throw new Error(`Selected AI provider ${providerId} requires an explicit model.`);
  }

  const resolvedConfig = await resolveAiProviderExecutionConfig(
    {
      providerId,
      modelId: providerConfig.model,
      baseUrl: providerConfig.baseUrl,
      transport: providerConfig.transport ?? "http-api",
    },
    {
      task: "translation",
      settings,
    },
  );

  const result = await translateWithResolvedAiProvider(input, resolvedConfig, {
    retryCount: settings.ai.retryCount,
  });

  return {
    text: result.text,
    providerId: result.providerId,
    model: result.modelId,
  };
}
