import { DEFAULT_FALLBACK_LANGUAGE_CODES } from "~/lib/language/orchestrator";
import { openExtensionHub } from "~/lib/browser/extension-hub";
import { registerBackgroundHandlers } from "~/lib/messaging/background-handlers";
import { createLogger } from "~/lib/shared/logger";

const logger = createLogger("background");

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener((details) => {
    logger.info("Extension installed", {
      id: browser.runtime.id,
      fallbackLanguages: [...DEFAULT_FALLBACK_LANGUAGE_CODES],
      reason: details.reason,
    });

    if (details.reason === "install") {
      void openExtensionHub("welcome").catch((error: unknown) => {
        logger.error("Failed to open extension hub after install", { error });
      });
    }
  });

  browser.action.onClicked.addListener(() => {
    void openExtensionHub("normal").catch((error: unknown) => {
      logger.error("Failed to open extension hub from toolbar click", { error });
    });
  });

  registerBackgroundHandlers();
});
