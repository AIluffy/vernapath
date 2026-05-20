import type { ExtensionMessage, ExtensionResponse } from "~/lib/platform/messaging/protocol";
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
  browser.runtime.onMessage.addListener(
    (message: ExtensionMessage, sender, sendResponse: (response: ExtensionResponse) => void) => {
      if (!canHandleBackgroundMessage(message)) {
        return false;
      }

      void dispatchBackgroundMessage(message, sender)
        .then((response) => {
          sendResponse(response);
        })
        .catch((error: unknown) => {
          logger.error("Background message dispatch failed", {
            error,
            type: message.type,
          });
          sendResponse(toErrorResponse(message.type, error));
        });

      return true;
    },
  );
}
