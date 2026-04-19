import {
  dispatchExecutionProviderTask,
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "~/lib/support/execution-providers/dispatcher";
import { runWebLlmOffscreenTask } from "~/lib/domains/ai/providers/webllm";
import type {
  ExtensionMessage,
  ExtensionResponse,
  OffscreenTaskPayload,
  OffscreenTaskResult,
} from "~/lib/platform/messaging/protocol";
import { createLogger } from "~/lib/support/shared/logger";

const logger = createLogger("offscreen-handlers");

async function runWebLlmTask(
  payload: Extract<
    OffscreenTaskPayload,
    {
      task:
        | "webllm.get-state"
        | "webllm.initialize"
        | "webllm.warmup"
        | "webllm.retry"
        | "webllm.unload"
        | "webllm.generate";
    }
  >,
): Promise<
  Extract<
    OffscreenTaskResult,
    {
      task:
        | "webllm.get-state"
        | "webllm.initialize"
        | "webllm.warmup"
        | "webllm.retry"
        | "webllm.unload"
        | "webllm.generate";
    }
  >
> {
  return runWebLlmOffscreenTask(payload);
}

export function registerOffscreenHandlers(): void {
  browser.runtime.onMessage.addListener(
    (message: ExtensionMessage, _sender, sendResponse: (response: ExtensionResponse) => void) => {
      if (message.type !== "offscreen.task.local") {
        return false;
      }

      void (async () => {
        try {
          if (message.payload.task === "execution.provider-task") {
            const result = await dispatchExecutionProviderTask(
              message.payload.providerTask,
              message.payload.providerId,
              {
                ...message.payload.providerContext,
                currentHost: "offscreen",
              },
            );

            sendResponse({
              ok: true,
              type: "offscreen.task.local",
              data: {
                task: "execution.provider-task",
                providerId: message.payload.providerId,
                status: result.status,
              },
            });
            return;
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
                currentHost: "offscreen",
              },
            );

            sendResponse({
              ok: true,
              type: "offscreen.task.local",
              data: {
                task: "execution.translate",
                providerId: message.payload.providerId,
                result,
              },
            });
            return;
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
                currentHost: "offscreen",
              },
            );

            sendResponse({
              ok: true,
              type: "offscreen.task.local",
              data: {
                task: "execution.translate-batch",
                providerId: message.payload.providerId,
                result,
              },
            });
            return;
          }

          if (
            message.payload.task === "webllm.get-state" ||
            message.payload.task === "webllm.initialize" ||
            message.payload.task === "webllm.warmup" ||
            message.payload.task === "webllm.retry" ||
            message.payload.task === "webllm.unload" ||
            message.payload.task === "webllm.generate"
          ) {
            const data = await runWebLlmTask(message.payload);

            sendResponse({
              ok: true,
              type: "offscreen.task.local",
              data,
            });
            return;
          }
        } catch (error: unknown) {
          logger.error("Offscreen task failed", {
            error: error instanceof Error ? error.message : String(error),
            task: message.payload.task,
          });
          sendResponse({
            ok: false,
            type: message.type,
            error: error instanceof Error ? error.message : "Offscreen task failed",
          });
        }
      })();

      return true;
    },
  );

  logger.debug("Offscreen handlers ready");
}
