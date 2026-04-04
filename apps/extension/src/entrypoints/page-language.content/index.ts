import { mount, unmount } from "svelte";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import "~/assets/styles/app.css";
import { hydrateCapabilityCache } from "~/lib/language/capability-cache";
import type { LanguageResolvePayload } from "~/lib/messaging/protocol";
import { hydrateRecipeCache } from "~/lib/language/recipe-cache";
import { registerContentHandlers } from "~/lib/messaging/content-handlers";
import { requestLanguageResolve } from "~/lib/messaging/rpc";
import type { SiteLanguageCapability } from "~/lib/language/types";
import { createLogger } from "~/lib/shared/logger";
import { STORAGE_KEYS } from "~/lib/storage/keys";
import { getSettings, type ExtensionSettings } from "~/lib/storage/settings";
import "./style.css";
import DebugPanelLauncher from "./ui/DebugPanelLauncher.svelte";
import FloatingLauncher from "./ui/FloatingLauncher.svelte";

const logger = createLogger("page-language.content");

type ContentPresentationMode = "hidden" | "compact" | "debug";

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

function resolvePresentationMode(settings: ExtensionSettings): ContentPresentationMode {
  if (!settings.showFloatingSwitcher) {
    return "hidden";
  }

  return settings.debug ? "debug" : "compact";
}

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",
  cssInjectionMode: "ui",
  async main(ctx) {
    registerContentHandlers();
    let currentSettings = await getSettings();
    let presentationMode = resolvePresentationMode(currentSettings);
    let compactState = createEmptyResolvePayload();
    let mounted = false;

    async function warmCaches(settings: ExtensionSettings): Promise<void> {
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

    const ui = await createShadowRootUi(ctx, {
      name: "page-language-switcher-root",
      position: "modal",
      anchor: "body",
      zIndex: 2147483647,
      isolateEvents: true,
      onMount(container) {
        const app =
          presentationMode === "debug"
            ? mount(DebugPanelLauncher, {
                target: container,
              })
            : mount(FloatingLauncher, {
                target: container,
                props: {
                  capability: compactState.capability,
                  entries: compactState.entries,
                  defaultTargetLanguage: currentSettings.defaultTargetLanguage,
                },
              });

        logger.info("Content UI mounted", {
          href: window.location.href,
          mode: presentationMode,
        });
        return {
          destroy() {
            unmount(app);
          },
        };
      },
      onRemove(mounted) {
        mounted?.destroy();
      },
    });

    async function syncUi(forceFresh = false): Promise<void> {
      if (presentationMode === "hidden") {
        if (mounted) {
          ui.remove();
          mounted = false;
        }
        return;
      }

      if (presentationMode === "compact") {
        await prepareCompactState(forceFresh);
      }

      if (mounted) {
        ui.remove();
      }

      ui.mount();
      mounted = true;
    }

    if (presentationMode !== "hidden") {
      await syncUi();
    }

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName !== "local" || !(STORAGE_KEYS.settings in changes)) {
        return;
      }

      const nextSettings = changes[STORAGE_KEYS.settings]?.newValue as
        | ExtensionSettings
        | undefined;
      if (!nextSettings) {
        return;
      }

      const nextMode = resolvePresentationMode(nextSettings);
      const modeChanged =
        nextMode !== presentationMode ||
        nextSettings.showFloatingSwitcher !== currentSettings.showFloatingSwitcher ||
        nextSettings.debug !== currentSettings.debug;
      const compactTargetChanged =
        nextMode === "compact" &&
        nextSettings.defaultTargetLanguage !== currentSettings.defaultTargetLanguage;

      currentSettings = nextSettings;
      presentationMode = nextMode;

      if (modeChanged || compactTargetChanged) {
        void syncUi();
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);
    ctx.onInvalidated(() => {
      browser.storage.onChanged.removeListener(handleStorageChange);
      if (mounted) {
        ui.remove();
      }
    });
  },
});
