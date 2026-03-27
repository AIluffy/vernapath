import { isAiProviderId } from "~/modules/ai/capabilities";
import { getAiProviderById } from "~/modules/ai/registry";
import { warmupWebLlmRuntime } from "~/modules/ai/runtime/webllm-runtime";
import { translateWithAiUseCase } from "~/modules/ai/use-cases/translation";
import type { AiProviderId } from "~/modules/ai/types";
import type { ExtensionMessage, ExtensionResponse } from "~/modules/messaging/protocol";
import { createLogger } from "~/modules/shared/logger";
import { getSettings } from "~/modules/storage/settings";
import { toTranslationProviderStatusFromAiState } from "~/modules/translation/providers/base";
import { wasmNmtTranslationProvider } from "~/modules/translation/providers/wasm-nmt";
import { translateBatch as translateBatchWithWasmNmt } from "~/modules/translation/providers/wasm-nmt-runtime";

const logger = createLogger("offscreen-handlers");

async function runProviderTask(
  task: "provider.get-status" | "provider.initialize" | "provider.warmup",
  providerId: string,
) {
  if (isAiProviderId(providerId)) {
    const provider = getAiProviderById(providerId);
    if (!provider) {
      throw new Error(`Missing AI provider ${providerId}`);
    }

    if (task === "provider.initialize") {
      await provider.ensureReady?.();
    }

    if (task === "provider.warmup") {
      if (providerId === "webllm") {
        const settings = await getSettings();
        await warmupWebLlmRuntime(settings.preferredWebllmModel);
      } else {
        await provider.ensureReady?.();
      }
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

          if (message.payload.task === "translation.batch") {
            const payload = message.payload;
            let translatedTexts: string[];

            if (isAiProviderId(payload.providerId)) {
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
