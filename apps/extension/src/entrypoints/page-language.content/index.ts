import { mount, unmount, type Component } from "svelte";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import "~/assets/styles/app.css";
import { hydrateCapabilityCache } from "~/lib/domains/language/capability-cache";
import type { LanguageResolvePayload } from "~/lib/platform/messaging/protocol";
import { hydrateRecipeCache } from "~/lib/domains/language/recipe-cache";
import { registerContentHandlers } from "~/lib/platform/messaging/content-handlers";
import { requestLanguageResolve } from "~/lib/platform/messaging/rpc";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import { createLogger } from "~/lib/support/shared/logger";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { getSettings, type ExtensionSettings } from "~/lib/platform/storage/settings";
import "./style.css";

const logger = createLogger("page-language.content");

type ContentPresentationMode = "hidden" | "compact" | "debug";
type ContentUiComponent = Component<{
  capability?: SiteLanguageCapability;
  entries?: LanguageResolvePayload["entries"];
  defaultTargetLanguage?: string;
}>;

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
    let currentUiComponent: ContentUiComponent | null = null;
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

    async function ensureUiComponent(
      mode: Exclude<ContentPresentationMode, "hidden">,
    ): Promise<void> {
      if (mode === "debug") {
        const module = await import("./ui/DebugPanelLauncher.svelte");
        currentUiComponent = module.default as ContentUiComponent;
        return;
      }

      const module = await import("./ui/FloatingLauncher.svelte");
      currentUiComponent = module.default as ContentUiComponent;
    }

    const ui = await createShadowRootUi(ctx, {
      name: "page-language-switcher-root",
      position: "modal",
      anchor: "body",
      zIndex: 2147483647,
      isolateEvents: true,
      onMount(container) {
        if (!currentUiComponent) {
          throw new Error(`Content UI component for "${presentationMode}" is not loaded.`);
        }

        const app = mount(currentUiComponent, {
          target: container,
          props:
            presentationMode === "debug"
              ? {}
              : {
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

      await ensureUiComponent(presentationMode);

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
