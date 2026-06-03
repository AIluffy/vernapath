import { getAiProviderCredentials } from "~/lib/domains/ai/credentials";
import { listLmStudioModels } from "~/lib/domains/ai/providers/lmstudio-models";
import type { ExtensionMessage, ExtensionResponse } from "~/lib/platform/messaging/protocol";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
} from "~/lib/domains/translation/settings-store";

type ProviderModelsMessage = Extract<ExtensionMessage, { type: "provider.models" }>;
type OllamaProviderModule = typeof import("~/lib/domains/ai/providers/ollama");

let ollamaProviderModulePromise: Promise<OllamaProviderModule> | undefined;

function loadOllamaProviderModule(): Promise<OllamaProviderModule> {
  ollamaProviderModulePromise ??= import("~/lib/domains/ai/providers/ollama").catch(
    (error: unknown) => {
      ollamaProviderModulePromise = undefined;
      throw error;
    },
  );

  return ollamaProviderModulePromise;
}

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
  const { inspectOllamaEndpoint } = await loadOllamaProviderModule();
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
