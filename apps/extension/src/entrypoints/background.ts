import { DEFAULT_FALLBACK_LANGUAGE_CODES } from "~/lib/domains/language/orchestrator";
import { openOrFocusDashboardPage } from "~/lib/platform/browser/dashboard-page";
import { captureDashboardTargetTab } from "~/lib/platform/runtime/dashboard-target";
import { createLogger } from "~/lib/support/shared/logger";

const logger = createLogger("background");

async function registerHandlers(): Promise<void> {
  const { registerBackgroundHandlers } =
    await import("~/lib/platform/messaging/background-handlers");
  registerBackgroundHandlers();
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener((details) => {
    logger.info("Extension installed", {
      id: browser.runtime.id,
      fallbackLanguages: [...DEFAULT_FALLBACK_LANGUAGE_CODES],
      reason: details.reason,
    });

    if (details.reason === "install") {
      void openOrFocusDashboardPage("onboarding").catch((error: unknown) => {
        logger.error("Failed to open dashboard page after install", { error });
      });
    }
  });

  browser.action.onClicked.addListener((tab) => {
    void Promise.resolve()
      .then(async () => {
        await captureDashboardTargetTab(tab);
        await openOrFocusDashboardPage("dashboard");
      })
      .catch((error: unknown) => {
        logger.error("Failed to open dashboard page from toolbar click", { error });
      });
  });

  void registerHandlers().catch((error: unknown) => {
    logger.error("Failed to register background handlers", { error });
  });
});
