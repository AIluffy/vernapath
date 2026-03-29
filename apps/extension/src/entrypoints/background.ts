import { DEFAULT_FALLBACK_LANGUAGE_CODES } from "~/lib/language/orchestrator";
import { openOrFocusExtensionApp } from "~/lib/browser/extension-app";
import { registerBackgroundHandlers } from "~/lib/messaging/background-handlers";
import { captureDashboardTargetTab } from "~/lib/runtime/dashboard-target";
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
      void openOrFocusExtensionApp("onboarding").catch((error: unknown) => {
        logger.error("Failed to open extension app after install", { error });
      });
    }
  });

  browser.action.onClicked.addListener((tab) => {
    void Promise.resolve()
      .then(async () => {
        await captureDashboardTargetTab(tab);
        await openOrFocusExtensionApp("dashboard");
      })
      .catch((error: unknown) => {
        logger.error("Failed to open extension app from toolbar click", { error });
      });
  });

  registerBackgroundHandlers();
});
