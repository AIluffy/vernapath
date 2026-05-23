import {
  resolveAiProviderExecutionConfig,
  translateWithResolvedAiProvider,
} from "~/lib/domains/ai/gateway";
import type { AiTranslateInput, AiTranslateResult } from "~/lib/domains/ai/types";
import { getAiSettings } from "~/lib/domains/ai/settings-store";
import { getTranslationSettings } from "~/lib/domains/translation/settings-store";
import { getFallbackProviderConfig } from "~/lib/domains/translation/selection";
import { isManagedAiTranslationProviderId } from "~/lib/domains/translation/providers/base";

export async function translateWithAiUseCase(input: AiTranslateInput): Promise<AiTranslateResult> {
  const [aiSettings, translationSettings] = await Promise.all([
    getAiSettings(),
    getTranslationSettings(),
  ]);
  const providerId = translationSettings.fallbackTranslation.selection.selectedProviderId;
  if (!isManagedAiTranslationProviderId(providerId)) {
    throw new Error(`Selected provider ${providerId} is not an AI translation provider.`);
  }

  const providerConfig = getFallbackProviderConfig(
    translationSettings.fallbackTranslation,
    providerId,
  );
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
      settings: aiSettings,
    },
  );

  const result = await translateWithResolvedAiProvider(input, resolvedConfig, {
    retryCount: aiSettings.retryCount,
  });

  return {
    text: result.text,
    providerId: result.providerId,
    model: result.modelId,
  };
}
