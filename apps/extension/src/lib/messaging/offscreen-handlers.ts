import { isAiProviderId } from "~/lib/ai/capabilities";
import { dispatchAiProviderTask, dispatchAiTranslateBatch } from "~/lib/ai/dispatcher";
import {
  generateWithWebLlmHost,
  getWebLlmHostState,
  initializeWebLlmHost,
  retryWebLlmHost,
  unloadWebLlmHost,
  warmupWebLlmHost,
} from "~/lib/ai/runtime/webllm-offscreen-host";
import type { StoredWebLlmRuntimeState } from "~/lib/ai/types";
import type {
  ExtensionMessage,
  ExtensionResponse,
  OffscreenTaskPayload,
  OffscreenTaskResult,
} from "~/lib/messaging/protocol";
import { createLogger } from "~/lib/shared/logger";
import { getSettings } from "~/lib/storage/settings";
import {
  buildTranslationProviderContext,
  runManagedTranslationProviderTask,
  translateBatchWithManagedTranslationProvider,
} from "~/lib/translation/provider-status";
import { toTranslationProviderStatusFromAiState } from "~/lib/translation/providers/base";

const logger = createLogger("offscreen-handlers");
async function runProviderTask(
  task: "provider.get-status" | "provider.initialize" | "provider.warmup",
  providerId: string,
) {
  if (isAiProviderId(providerId)) {
    const result = await dispatchAiProviderTask(
      {
        task,
        providerId,
      },
      {
        currentHost: "offscreen",
      },
    );
    return toTranslationProviderStatusFromAiState(result.state);
  }

  const settings = await getSettings();
  return runManagedTranslationProviderTask(
    task,
    providerId,
    settings,
    buildTranslationProviderContext(settings),
  );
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
  if (payload.task === "webllm.get-state") {
    return {
      task: payload.task,
      state: await getWebLlmHostState(payload.model),
    } as const;
  }

  if (payload.task === "webllm.initialize") {
    return {
      task: payload.task,
      state: await initializeWebLlmHost(payload.model),
    } as const;
  }

  if (payload.task === "webllm.warmup") {
    return {
      task: payload.task,
      state: await warmupWebLlmHost(payload.model),
    } as const;
  }

  if (payload.task === "webllm.retry") {
    return {
      task: payload.task,
      state: await retryWebLlmHost(payload.model),
    } as const;
  }

  if (payload.task === "webllm.unload") {
    return {
      task: payload.task,
      state: await unloadWebLlmHost(payload.model),
    } as const;
  }

  if (payload.task !== "webllm.generate") {
    throw new Error(`Unsupported WebLLM offscreen task: ${payload.task}`);
  }

  const generated = await generateWithWebLlmHost(payload.input, payload.model);
  return {
    task: payload.task,
    state: generated.state,
    result: {
      text: generated.text,
      providerId: "webllm",
      model: generated.model,
      raw: generated.raw,
    },
  } as const;
}

export function registerOffscreenHandlers(): void {
  browser.runtime.onMessage.addListener(
    (message: ExtensionMessage, _sender, sendResponse: (response: ExtensionResponse) => void) => {
      if (message.type !== "offscreen.task.local") {
        return false;
      }

      void (async () => {
        try {
          if (
            message.payload.task === "provider.get-status" ||
            message.payload.task === "provider.initialize" ||
            message.payload.task === "provider.warmup"
          ) {
            const status = await runProviderTask(message.payload.task, message.payload.providerId);

            sendResponse({
              ok: true,
              type: "offscreen.task.local",
              data: {
                task: message.payload.task,
                providerId: message.payload.providerId,
                status,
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

          if (message.payload.task === "translation.batch") {
            const payload = message.payload;
            const settings = await getSettings();
            const translatedTexts = isAiProviderId(payload.providerId)
              ? (
                  await dispatchAiTranslateBatch(
                    {
                      providerId: payload.providerId,
                      sourceLang: payload.sourceLanguage,
                      targetLang: payload.targetLanguage,
                      texts: payload.texts,
                      model: payload.providerContext?.model,
                      baseUrl: payload.providerContext?.baseUrl,
                      transport: payload.providerContext?.transport,
                    },
                    {
                      currentHost: "offscreen",
                    },
                  )
                ).texts
              : await translateBatchWithManagedTranslationProvider(
                  payload.providerId,
                  {
                    sourceLanguage: payload.sourceLanguage,
                    targetLanguage: payload.targetLanguage,
                    texts: payload.texts,
                  },
                  buildTranslationProviderContext(settings, {
                    ...payload.providerContext,
                    sourceLanguage: payload.sourceLanguage,
                    targetLanguage: payload.targetLanguage,
                  }),
                );

            sendResponse({
              ok: true,
              type: "offscreen.task.local",
              data: {
                task: "translation.batch",
                providerId: message.payload.providerId,
                translatedTexts,
              },
            });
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
