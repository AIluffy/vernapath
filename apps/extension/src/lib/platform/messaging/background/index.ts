import type { ExtensionMessage, ExtensionResponse } from "~/lib/platform/messaging/protocol";
import {
  createExtensionMessage,
  onMessage,
  type ExtensionMessageResponse,
  type ExtensionMessageType,
} from "~/lib/platform/messaging/core";
import { createLogger } from "~/lib/support/shared/logger";
import { canHandleLanguageBackgroundMessage, handleLanguageBackgroundMessage } from "./language";
import { canHandleOffscreenBackgroundMessage, handleOffscreenBackgroundMessage } from "./offscreen";
import {
  canHandleProviderModelsBackgroundMessage,
  handleProviderModelsBackgroundMessage,
} from "./provider-models";
import { canHandleStorageBackgroundMessage, handleStorageBackgroundMessage } from "./storage";
import {
  canHandleTranslationBackgroundMessage,
  handleTranslationBackgroundMessage,
} from "./translation";

const logger = createLogger("background-handlers");
const BACKGROUND_MESSAGE_TYPES = [
  "storage.local.proxy",
  "offscreen.task",
  "dashboard.open",
  "language.resolve",
  "language.switch",
  "translation.fallback",
  "translation.restore",
  "provider.models",
] as const satisfies readonly ExtensionMessageType[];

type BackgroundSender = {
  tab?: {
    id?: number;
    url?: string;
    title?: string;
  };
};

function toErrorResponse(type: ExtensionMessage["type"], error: unknown): ExtensionResponse {
  return {
    ok: false,
    type,
    error: error instanceof Error ? error.message : "Unknown background error",
  };
}

export function canHandleBackgroundMessage(message: ExtensionMessage): boolean {
  return (
    canHandleStorageBackgroundMessage(message) ||
    canHandleOffscreenBackgroundMessage(message) ||
    canHandleLanguageBackgroundMessage(message) ||
    canHandleTranslationBackgroundMessage(message) ||
    canHandleProviderModelsBackgroundMessage(message)
  );
}

export async function dispatchBackgroundMessage(
  message: ExtensionMessage,
  sender: BackgroundSender,
): Promise<ExtensionResponse> {
  if (canHandleStorageBackgroundMessage(message)) {
    return handleStorageBackgroundMessage(message);
  }

  if (canHandleOffscreenBackgroundMessage(message)) {
    return handleOffscreenBackgroundMessage(message);
  }

  if (canHandleLanguageBackgroundMessage(message)) {
    return handleLanguageBackgroundMessage(message, sender);
  }

  if (canHandleTranslationBackgroundMessage(message)) {
    return handleTranslationBackgroundMessage(message, sender);
  }

  if (canHandleProviderModelsBackgroundMessage(message)) {
    return handleProviderModelsBackgroundMessage(message);
  }

  throw new Error(`Unhandled background message: ${message.type}`);
}

export function registerBackgroundHandlers(): void {
  for (const type of BACKGROUND_MESSAGE_TYPES) {
    onMessage(type, async (message) => {
      const extensionMessage = createExtensionMessage(message.type, message.data as never);
      if (!canHandleBackgroundMessage(extensionMessage)) {
        return toErrorResponse(
          extensionMessage.type,
          `Unhandled background message: ${type}`,
        ) as ExtensionMessageResponse<typeof type>;
      }

      try {
        return (await dispatchBackgroundMessage(
          extensionMessage,
          message.sender,
        )) as ExtensionMessageResponse<typeof type>;
      } catch (error: unknown) {
        logger.error("Background message dispatch failed", {
          error,
          type: extensionMessage.type,
        });
        return toErrorResponse(extensionMessage.type, error) as ExtensionMessageResponse<
          typeof type
        >;
      }
    });
  }
}
