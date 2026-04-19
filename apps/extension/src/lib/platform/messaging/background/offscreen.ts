import { runOffscreenTask } from "~/lib/platform/browser/offscreen";
import {
  dispatchExecutionProviderTask,
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "~/lib/support/execution-providers/dispatcher";
import { recordRuntimeFailure, recordRuntimeSuccess } from "~/lib/platform/runtime/mode-manager";
import type { ExtensionMessage, ExtensionResponse } from "~/lib/platform/messaging/protocol";

export function canHandleOffscreenBackgroundMessage(
  message: ExtensionMessage,
): message is Extract<ExtensionMessage, { type: "offscreen.task" }> {
  return message.type === "offscreen.task";
}

export async function handleOffscreenBackgroundMessage(
  message: Extract<ExtensionMessage, { type: "offscreen.task" }>,
): Promise<ExtensionResponse> {
  try {
    const data = await (async () => {
      if (message.payload.task === "execution.provider-task") {
        const result = await dispatchExecutionProviderTask(
          message.payload.providerTask,
          message.payload.providerId,
          {
            ...message.payload.providerContext,
            currentHost: "background",
          },
        );

        return {
          task: "execution.provider-task",
          providerId: message.payload.providerId,
          status: result.status,
        } as const;
      }

      if (message.payload.task === "execution.translate") {
        const result = await dispatchExecutionTranslate(
          {
            providerId: message.payload.providerId,
            sourceLanguage: message.payload.sourceLanguage,
            targetLanguage: message.payload.targetLanguage,
            text: message.payload.text,
          },
          {
            ...message.payload.providerContext,
            currentHost: "background",
          },
        );

        return {
          task: "execution.translate",
          providerId: message.payload.providerId,
          result,
        } as const;
      }

      if (message.payload.task === "execution.translate-batch") {
        const result = await dispatchExecutionTranslateBatch(
          {
            providerId: message.payload.providerId,
            sourceLanguage: message.payload.sourceLanguage,
            targetLanguage: message.payload.targetLanguage,
            texts: message.payload.texts,
          },
          {
            ...message.payload.providerContext,
            currentHost: "background",
          },
        );

        return {
          task: "execution.translate-batch",
          providerId: message.payload.providerId,
          result,
        } as const;
      }

      return runOffscreenTask(message.payload);
    })();

    await recordRuntimeSuccess("offscreen");

    return {
      ok: true,
      type: "offscreen.task",
      data,
    };
  } catch (error: unknown) {
    await recordRuntimeFailure("offscreen", "Offscreen task dispatch failed.");
    throw error;
  }
}
