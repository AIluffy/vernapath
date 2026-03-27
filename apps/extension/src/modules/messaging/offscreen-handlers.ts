import { isAiProviderId } from "~/modules/ai/capabilities";
import { translateWithAiUseCase } from "~/modules/ai/use-cases/translation";
import { createLogger } from "~/modules/shared/logger";
import type { ExtensionMessage, ExtensionResponse } from "~/modules/messaging/protocol";
import { getTranslationProviderById } from "~/modules/translation/providers/registry";

const logger = createLogger("offscreen-handlers");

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
            const provider = getTranslationProviderById(message.payload.providerId);
            if (!provider) {
              throw new Error(`Missing provider ${message.payload.providerId}`);
            }

            const status =
              message.payload.task === "provider.initialize" && provider.initialize
                ? await provider.initialize()
                : message.payload.task === "provider.warmup" && provider.warmup
                  ? await provider.warmup()
                  : await provider.getStatus();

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
            const translatedTexts = await Promise.all(
              payload.texts.map(async (text) => {
                if (isAiProviderId(payload.providerId)) {
                  const result = await translateWithAiUseCase(
                    {
                      sourceLang: payload.sourceLanguage,
                      targetLang: payload.targetLanguage,
                      text,
                    },
                    {
                      preferredProviderIds: [payload.providerId],
                    },
                  );
                  return result.text;
                }

                const provider = getTranslationProviderById(payload.providerId);
                if (!provider) {
                  throw new Error(`Missing provider ${message.payload.providerId}`);
                }

                return provider.translate({
                  sourceLanguage: payload.sourceLanguage,
                  targetLanguage: payload.targetLanguage,
                  text,
                });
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
