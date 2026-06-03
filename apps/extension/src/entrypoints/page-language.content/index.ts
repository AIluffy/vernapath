import { hydrateCapabilityCache } from "~/lib/domains/language/capability-cache";
import type { LanguageResolvePayload } from "~/lib/platform/messaging/protocol";
import { hydrateRecipeCache } from "~/lib/domains/language/recipe-cache";
import {
  registerContentHandlers,
  subscribeLanguageStatus,
} from "~/lib/platform/messaging/content-handlers";
import { requestLanguageResolve } from "~/lib/platform/messaging/rpc";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import { createLogger } from "~/lib/support/shared/logger";
import { STORAGE_ITEMS } from "~/lib/platform/storage/items";
import { getSettings, type SettingsState } from "~/lib/domains/settings/store";
import { resolveContentUiPlan } from "./content-ui-plan";
import { createPageLanguageUiManager } from "./ui-manager";

const logger = createLogger("page-language.content");

function createEmptyCapability(): SiteLanguageCapability {
  return {
    supportedLanguages: [],
    confidence: 0,
    switchMode: "unknown",
  };
}

function createEmptyResolvePayload(): LanguageResolvePayload {
  return {
    capability: createEmptyCapability(),
    entries: [],
  };
}

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",
  cssInjectionMode: "ui",
  async main(ctx) {
    registerContentHandlers();
    const uiManager = await createPageLanguageUiManager(ctx);
    let currentSettings = await getSettings();
    let currentUiPlan = resolveContentUiPlan(currentSettings);
    let compactState = createEmptyResolvePayload();

    async function warmCaches(settings: SettingsState): Promise<void> {
      if (!settings.recipeCacheEnabled) {
        return;
      }

      await Promise.all([
        hydrateCapabilityCache(window.location.href),
        hydrateRecipeCache(window.location.href),
      ]);
    }

    async function prepareCompactState(forceFresh = false): Promise<void> {
      try {
        await warmCaches(currentSettings);
        compactState = await requestLanguageResolve({ forceFresh });
      } catch (error: unknown) {
        compactState = createEmptyResolvePayload();
        logger.warn("Failed to prepare compact launcher state", {
          error,
          href: window.location.href,
        });
      }
    }

    async function syncUi(forceFresh = false): Promise<void> {
      currentUiPlan = resolveContentUiPlan(currentSettings);

      if (currentUiPlan.showProductionLauncher || currentUiPlan.showDebugLauncher) {
        await prepareCompactState(forceFresh);
      }

      await uiManager.sync({
        defaultTargetLanguage: currentSettings.defaultTargetLanguage,
        resolvePayload: compactState,
        uiPlan: currentUiPlan,
      });
    }

    const unsubscribeProgressLazyMount = subscribeLanguageStatus((payload) => {
      if (payload.translationProgress) {
        void uiManager.mountProgressUi(payload.translationProgress);
      }
    });

    if (currentUiPlan.showContentUi) {
      await syncUi();
    }

    const unwatchSettings = STORAGE_ITEMS.settings.watch((newValue) => {
      if (!newValue) {
        return;
      }

      void getSettings().then((nextSettings) => {
        const nextUiPlan = resolveContentUiPlan(nextSettings);
        const uiPlanChanged =
          nextUiPlan.showContentUi !== currentUiPlan.showContentUi ||
          nextUiPlan.showDebugLauncher !== currentUiPlan.showDebugLauncher ||
          nextUiPlan.showProductionLauncher !== currentUiPlan.showProductionLauncher;
        const launcherTargetChanged =
          (nextUiPlan.showProductionLauncher || nextUiPlan.showDebugLauncher) &&
          nextSettings.defaultTargetLanguage !== currentSettings.defaultTargetLanguage;

        currentSettings = nextSettings;
        currentUiPlan = nextUiPlan;

        if (uiPlanChanged || launcherTargetChanged) {
          void syncUi();
        }
      });
    });

    ctx.onInvalidated(() => {
      unwatchSettings();
      unsubscribeProgressLazyMount();
      uiManager.removeAll();
    });
  },
});
