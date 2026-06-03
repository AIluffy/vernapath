import {
  dispatchExecutionProviderTask,
  dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch,
} from "~/lib/support/execution-providers/dispatcher";
import { toExecutionProviderStatusFromAiState } from "~/lib/support/execution-providers/ai-status";
import type {
  ExtensionMessage,
  ExtensionResponse,
  OffscreenTaskPayload,
  OffscreenTaskResult,
} from "~/lib/platform/messaging/protocol";
import type { TranslationProviderContext } from "~/lib/domains/translation/providers/base";
import { createLogger } from "~/lib/support/shared/logger";

const logger = createLogger("offscreen-handlers");
const WEBLLM_PROVIDER_ID = "webllm";
const WEBLLM_TRANSPORT = "browser-direct";

type WebLlmProviderModule = typeof import("~/lib/domains/ai/providers/webllm");

type ExecutionProviderTaskPayload = Extract<
  OffscreenTaskPayload,
  { task: "execution.provider-task" }
>;
type ExecutionTranslatePayload = Extract<OffscreenTaskPayload, { task: "execution.translate" }>;

let webLlmProviderModulePromise: Promise<WebLlmProviderModule> | undefined;

function loadWebLlmProviderModule(): Promise<WebLlmProviderModule> {
  webLlmProviderModulePromise ??= import("~/lib/domains/ai/providers/webllm").catch(
    (error: unknown) => {
      webLlmProviderModulePromise = undefined;
      throw error;
    },
  );

  return webLlmProviderModulePromise;
}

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
  const { runWebLlmOffscreenTask } = await loadWebLlmProviderModule();
  return runWebLlmOffscreenTask(payload);
}

function toOffscreenWebLlmContext(
  context: Partial<TranslationProviderContext> | undefined,
): Partial<TranslationProviderContext> & { currentHost: "offscreen" } {
  return {
    ...context,
    currentHost: "offscreen",
  };
}

async function runWebLlmProviderTask(
  payload: ExecutionProviderTaskPayload,
): Promise<Extract<OffscreenTaskResult, { task: "execution.provider-task" }>> {
  const { webLlmAiProvider } = await loadWebLlmProviderModule();
  if (!webLlmAiProvider.runTask) {
    throw new Error("WebLLM provider does not support lifecycle tasks.");
  }

  const state = await webLlmAiProvider.runTask({
    ...toOffscreenWebLlmContext(payload.providerContext),
    task: payload.providerTask,
  });

  return {
    task: "execution.provider-task",
    providerId: WEBLLM_PROVIDER_ID,
    status: toExecutionProviderStatusFromAiState(state),
  };
}

async function runWebLlmTranslate(
  payload: ExecutionTranslatePayload,
): Promise<OffscreenTaskResult> {
  const { webLlmAiProvider } = await loadWebLlmProviderModule();
  const context = toOffscreenWebLlmContext(payload.providerContext);
  const translated = await webLlmAiProvider.translate({
    sourceLang: payload.sourceLanguage,
    targetLang: payload.targetLanguage,
    text: payload.text,
    model: context.model,
    prompt: context.prompt,
    baseUrl: context.baseUrl,
    transport: context.transport,
    currentHost: context.currentHost,
    timeoutMs: context.timeoutMs,
  });

  return {
    task: "execution.translate",
    providerId: WEBLLM_PROVIDER_ID,
    result: {
      texts: [translated.text],
      providerId: WEBLLM_PROVIDER_ID,
      transport: context.transport ?? WEBLLM_TRANSPORT,
      executionHost: "offscreen",
      executionMode: "single",
      model: translated.model ?? context.model,
      baseUrl: context.baseUrl,
      registryUrl: context.registryUrl,
    },
  };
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
            if (message.payload.providerId === WEBLLM_PROVIDER_ID) {
              sendResponse({
                ok: true,
                type: "offscreen.task.local",
                data: await runWebLlmProviderTask(message.payload),
              });
              return;
            }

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
            if (message.payload.providerId === WEBLLM_PROVIDER_ID) {
              sendResponse({
                ok: true,
                type: "offscreen.task.local",
                data: await runWebLlmTranslate(message.payload),
              });
              return;
            }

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
