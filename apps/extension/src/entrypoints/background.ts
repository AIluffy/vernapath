import { DEFAULT_FALLBACK_LANGUAGE_CODES } from "~/lib/language/orchestrator";
import { registerBackgroundHandlers } from "~/lib/messaging/background-handlers";
import { createLogger } from "~/lib/shared/logger";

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
