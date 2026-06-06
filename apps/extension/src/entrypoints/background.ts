import { DEFAULT_FALLBACK_LANGUAGE_CODES } from "~/lib/domains/language/orchestrator";
import { registerOllamaCorsBypassRule } from "~/lib/platform/browser/ollama-cors";
import { registerBackgroundHandlers } from "~/lib/platform/messaging/background-handlers";
import { registerTabRuntimeLifecycleHandlers } from "~/lib/platform/runtime/tab-lifecycle";
import { createLogger } from "~/lib/support/shared/logger";

const logger = createLogger("background");

export default defineBackground(() => {
  registerBackgroundHandlers();
  registerTabRuntimeLifecycleHandlers();
  void registerOllamaCorsBypassRule();

  browser.runtime.onInstalled.addListener((details) => {
    logger.info("Extension installed", {
      id: browser.runtime.id,
      fallbackLanguages: [...DEFAULT_FALLBACK_LANGUAGE_CODES],
      reason: details.reason,
    });
  });

  logger.info("Toolbar popup registered");
});
