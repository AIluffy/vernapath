import { DEFAULT_FALLBACK_LANGUAGE_CODES } from "~/modules/language/orchestrator";
import { registerBackgroundHandlers } from "~/modules/messaging/background-handlers";
import { createLogger } from "~/modules/shared/logger";

const logger = createLogger("background");

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => {
    logger.info("Extension installed", {
      id: browser.runtime.id,
      fallbackLanguages: [...DEFAULT_FALLBACK_LANGUAGE_CODES],
    });
  });

  registerBackgroundHandlers();
});
