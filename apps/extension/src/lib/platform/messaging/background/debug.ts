import {
  clearPageDebugPanelCaches,
  getPageDebugPanelSnapshot,
} from "~/lib/support/diagnostics/page-debug-panel";
import { getAiProviderCredentials } from "~/lib/domains/ai/credentials";
import { inspectOllamaEndpoint } from "~/lib/domains/ai/providers/ollama";
import { listLmStudioModels } from "~/lib/domains/ai/providers/lmstudio-models";
import { getSettings } from "~/lib/platform/storage/settings";
import type { ExtensionMessage, ExtensionResponse } from "~/lib/platform/messaging/protocol";

type BackgroundSender = {
  tab?: {
    id?: number;
    url?: string;
    title?: string;
  };
};

type DebugMessage = Extract<
  ExtensionMessage,
  { type: "debug.panel.snapshot" | "debug.panel.clear-page-caches" | "debug.provider-models" }
>;

function requireTabContext(sender: BackgroundSender): {
  tabId: number;
  url?: string;
  title?: string;
} {
  const tabId = sender.tab?.id;
  if (tabId == null) {
    throw new Error("Missing sender tab context");
  }

  return {
    tabId,
    url: sender.tab?.url,
    title: sender.tab?.title,
  };
}

export function canHandleDebugBackgroundMessage(
  message: ExtensionMessage,
): message is DebugMessage {
  return (
    message.type === "debug.panel.snapshot" ||
    message.type === "debug.panel.clear-page-caches" ||
    message.type === "debug.provider-models"
  );
}

export async function handleDebugBackgroundMessage(
  message: DebugMessage,
  sender: BackgroundSender,
): Promise<ExtensionResponse> {
  if (message.type === "debug.provider-models") {
    const settings = await getSettings();
    if (message.payload.providerId === "lmstudio") {
      const models = await listLmStudioModels(
        message.payload.baseUrl ?? settings.fallbackTranslation.providerConfigs.lmstudio?.baseUrl,
        await getAiProviderCredentials("lmstudio"),
      );

      return {
        ok: true,
        type: "debug.provider-models",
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
      type: "debug.provider-models",
      data: {
        providerId: message.payload.providerId,
        models: inspection.models,
        detectedModel: inspection.detectedModel,
      },
    };
  }

  const target = requireTabContext(sender);

  if (message.type === "debug.panel.snapshot") {
    return {
      ok: true,
      type: "debug.panel.snapshot",
      data: await getPageDebugPanelSnapshot(target, {
        forceFresh: message.payload?.forceFresh,
      }),
    };
  }

  return {
    ok: true,
    type: "debug.panel.clear-page-caches",
    data: await clearPageDebugPanelCaches(target),
  };
}
