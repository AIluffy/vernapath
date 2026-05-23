import { getAiProviderCredentials } from "~/lib/domains/ai/credentials";
import { inspectOllamaEndpoint } from "~/lib/domains/ai/providers/ollama";
import { listLmStudioModels } from "~/lib/domains/ai/providers/lmstudio-models";
import type { ExtensionMessage, ExtensionResponse } from "~/lib/platform/messaging/protocol";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
} from "~/lib/domains/translation/settings-store";

type ProviderModelsMessage = Extract<ExtensionMessage, { type: "provider.models" }>;

export function canHandleProviderModelsBackgroundMessage(
  message: ExtensionMessage,
): message is ProviderModelsMessage {
  return message.type === "provider.models";
}

export async function handleProviderModelsBackgroundMessage(
  message: ProviderModelsMessage,
): Promise<ExtensionResponse> {
  const settings = await getTranslationSettings();
  if (message.payload.providerId === "lmstudio") {
    const lmstudioSettings = getProviderSettingsEntry(settings, "lmstudio");
    const models = await listLmStudioModels(
      message.payload.baseUrl ?? lmstudioSettings.baseUrl,
      await getAiProviderCredentials("lmstudio"),
    );

    return {
      ok: true,
      type: "provider.models",
      data: {
        providerId: message.payload.providerId,
        models,
        detectedModel: models[0],
      },
    };
  }

  const baseUrl = message.payload.baseUrl ?? settings.ollamaBaseUrl;
  const inspection = await inspectOllamaEndpoint(baseUrl);

  return {
    ok: true,
    type: "provider.models",
    data: {
      providerId: message.payload.providerId,
      models: inspection.models,
      detectedModel: inspection.detectedModel,
    },
  };
}
