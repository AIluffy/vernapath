import { runOffscreenTask } from "~/lib/platform/browser/offscreen";
import { recordRuntimeFailure, recordRuntimeSuccess } from "~/lib/platform/runtime/mode-manager";
import { createLogger } from "~/lib/support/shared/logger";
import type { ExtensionMessage, ExtensionResponse } from "~/lib/platform/messaging/protocol";

const logger = createLogger("background-offscreen");

type ExecutionDispatcherModule = typeof import("~/lib/support/execution-providers/dispatcher");

let executionDispatcherModulePromise: Promise<ExecutionDispatcherModule> | undefined;

function loadExecutionDispatcher(): Promise<ExecutionDispatcherModule> {
  executionDispatcherModulePromise ??= import("~/lib/support/execution-providers/dispatcher").catch(
    (error: unknown) => {
      executionDispatcherModulePromise = undefined;
      throw error;
    },
  );

  return executionDispatcherModulePromise;
}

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
        if (message.payload.providerTask !== "provider.get-status") {
          logger.info("Provider task received in background", {
            providerId: message.payload.providerId,
            task: message.payload.providerTask,
            transport: message.payload.providerContext?.transport,
          });
        }
        const { dispatchExecutionProviderTask } = await loadExecutionDispatcher();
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
        logger.info("Translate task received in background", {
          providerId: message.payload.providerId,
          targetLanguage: message.payload.targetLanguage,
          textLength: message.payload.text.length,
        });
        const { dispatchExecutionTranslate } = await loadExecutionDispatcher();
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
        logger.info("Batch translate task received in background", {
          providerId: message.payload.providerId,
          targetLanguage: message.payload.targetLanguage,
          textCount: message.payload.texts.length,
        });
        const { dispatchExecutionTranslateBatch } = await loadExecutionDispatcher();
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
