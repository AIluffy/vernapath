import { isAiProviderId } from "~/lib/ai/capabilities";
import { getAiProviderById } from "~/lib/ai/registry";
import {
  generateWithWebLlmHost,
  getWebLlmHostState,
  initializeWebLlmHost,
  retryWebLlmHost,
  unloadWebLlmHost,
  warmupWebLlmHost,
} from "~/lib/ai/runtime/webllm-offscreen-host";
import { getWebLlmRuntimeMessage } from "~/lib/ai/runtime/webllm-runtime";
import { translateWithAiUseCase } from "~/lib/ai/use-cases/translation";
import type { AiProviderId, AiProviderState, StoredWebLlmRuntimeState } from "~/lib/ai/types";
import type {
  ExtensionMessage,
  ExtensionResponse,
  OffscreenTaskPayload,
  OffscreenTaskResult,
} from "~/lib/messaging/protocol";
import { createLogger } from "~/lib/shared/logger";
import { getSettings } from "~/lib/storage/settings";
import { toTranslationProviderStatusFromAiState } from "~/lib/translation/providers/base";
import { wasmNmtTranslationProvider } from "~/lib/translation/providers/wasm-nmt";
import { translateBatch as translateBatchWithWasmNmt } from "~/lib/translation/providers/wasm-nmt-runtime";

const logger = createLogger("offscreen-handlers");
const WEBLLM_TRANSLATION_GENERATION_CONFIG = {
  kind: "translation",
  temperature: 0,
  maxTokens: 256,
} as const;

function toWebLlmAiProviderState(state: StoredWebLlmRuntimeState): AiProviderState {
  return {
    id: "webllm",
    status: state.state,
    available: state.state === "ready",
    message: getWebLlmRuntimeMessage(state),
    modelId: state.model,
    updatedAt: Date.now(),
  };
}

async function runProviderTask(
  task: "provider.get-status" | "provider.initialize" | "provider.warmup",
  providerId: string,
) {
  if (providerId === "webllm") {
    const settings = await getSettings();
    const model = settings.preferredWebllmModel;
    const state =
      task === "provider.get-status"
        ? await getWebLlmHostState(model)
        : task === "provider.initialize"
          ? await initializeWebLlmHost(model)
          : await warmupWebLlmHost(model);
    return toTranslationProviderStatusFromAiState(toWebLlmAiProviderState(state));
  }

  if (isAiProviderId(providerId)) {
    const provider = getAiProviderById(providerId);
    if (!provider) {
      throw new Error(`Missing AI provider ${providerId}`);
    }

    if (task === "provider.initialize") {
      await provider.ensureReady?.();
    }

    if (task === "provider.warmup") {
      await provider.ensureReady?.();
    }

    return toTranslationProviderStatusFromAiState(await provider.getStatus());
  }

  if (providerId === "wasm-nmt") {
    if (task === "provider.initialize" || task === "provider.warmup") {
      return (
        (await wasmNmtTranslationProvider.initialize?.()) ??
        (await wasmNmtTranslationProvider.getStatus())
      );
    }

    return wasmNmtTranslationProvider.getStatus();
  }

  throw new Error(`Missing provider ${providerId}`);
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

async function translateTextWithWebLlm(
  text: string,
  payload: {
    sourceLanguage?: string;
    targetLanguage: string;
  },
): Promise<string> {
  const settings = await getSettings();
  const generated = await generateWithWebLlmHost(
    {
      system: "Translate the provided text and return only the translated result.",
      prompt: [
        `Target language: ${payload.targetLanguage}`,
        payload.sourceLanguage ? `Source language: ${payload.sourceLanguage}` : undefined,
        text,
      ]
        .filter(Boolean)
        .join("\n"),
      generation: WEBLLM_TRANSLATION_GENERATION_CONFIG,
    },
    settings.preferredWebllmModel,
  );

  if (!generated.text.trim()) {
    throw new Error("WebLLM returned an empty translation result.");
  }

  return generated.text;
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
            let translatedTexts: string[];

            if (payload.providerId === "webllm") {
              translatedTexts = await Promise.all(
                payload.texts.map((text) =>
                  translateTextWithWebLlm(text, {
                    sourceLanguage: payload.sourceLanguage,
                    targetLanguage: payload.targetLanguage,
                  }),
                ),
              );
            } else if (isAiProviderId(payload.providerId)) {
              const preferredProviderId: AiProviderId = payload.providerId;
              translatedTexts = await Promise.all(
                payload.texts.map(async (text) => {
                  const result = await translateWithAiUseCase(
                    {
                      sourceLang: payload.sourceLanguage,
                      targetLang: payload.targetLanguage,
                      text,
                    },
                    {
                      preferredProviderIds: [preferredProviderId],
                      allowFallback: false,
                    },
                  );
                  return result.text;
                }),
              );
            } else {
              translatedTexts = await translateBatchWithWasmNmt(payload.texts, {
                sourceLanguage: payload.sourceLanguage,
                targetLanguage: payload.targetLanguage,
              });
            }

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
