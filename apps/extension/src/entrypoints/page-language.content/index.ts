import { mount, unmount, type Component } from "svelte";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import "~/assets/styles/app.css";
import { hydrateCapabilityCache } from "~/lib/domains/language/capability-cache";
import type { LanguageResolvePayload } from "~/lib/platform/messaging/protocol";
import { hydrateRecipeCache } from "~/lib/domains/language/recipe-cache";
import {
  registerContentHandlers,
  subscribeLanguageStatus,
} from "~/lib/platform/messaging/content-handlers";
import { requestLanguageResolve } from "~/lib/platform/messaging/rpc";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import type { TranslationProgress } from "~/lib/domains/translation/types";
import { createLogger } from "~/lib/support/shared/logger";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { getSettings, type ExtensionSettings } from "~/lib/platform/storage/settings";
import { resolveContentUiPlan } from "./content-ui-plan";
import "./style.css";

const logger = createLogger("page-language.content");

type ContentUiComponent = Component<{
  capability?: SiteLanguageCapability;
  entries?: LanguageResolvePayload["entries"];
  defaultTargetLanguage?: string;
  showCompactLauncher?: boolean;
}>;
type ProgressUiComponent = Component<{
  initialProgress?: TranslationProgress | null;
}>;

async function loadLazyComponent<TComponent extends Component>(
  currentComponent: TComponent | null,
  loadModule: () => Promise<{ default: Component }>,
): Promise<TComponent> {
  if (currentComponent) {
    return currentComponent;
  }

  const module = await loadModule();
  return module.default as TComponent;
}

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
    let currentSettings = await getSettings();
    let currentUiPlan = resolveContentUiPlan(currentSettings);
    let compactState = createEmptyResolvePayload();
    let currentUiComponent: ContentUiComponent | null = null;
    let currentProgressComponent: ProgressUiComponent | null = null;
    let initialProgressForMount: TranslationProgress | null = null;
    let mounted = false;
    let progressMounted = false;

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

    async function ensureUiComponent(): Promise<void> {
      currentUiComponent = await loadLazyComponent(
        currentUiComponent,
        () => import("./ui/PageLanguageLauncher.svelte"),
      );
    }

    async function ensureProgressUiComponent(): Promise<void> {
      currentProgressComponent = await loadLazyComponent(
        currentProgressComponent,
        () => import("./ui/PageTranslationProgress.svelte"),
      );
    }

    const ui = await createShadowRootUi(ctx, {
      name: "page-language-switcher-root",
      position: "modal",
      anchor: "body",
      zIndex: 2147483647,
      isolateEvents: true,
      onMount(container) {
        if (!currentUiComponent) {
          throw new Error("Content UI component is not loaded.");
        }

        const app = mount(currentUiComponent, {
          target: container,
          props: {
            capability: compactState.capability,
            entries: compactState.entries,
            defaultTargetLanguage: currentSettings.defaultTargetLanguage,
            showCompactLauncher: currentUiPlan.showCompactLauncher,
          },
        });

        logger.info("Content UI mounted", {
          href: window.location.href,
          showCompactLauncher: currentUiPlan.showCompactLauncher,
        });
        return {
          destroy() {
            void unmount(app);
          },
        };
      },
      onRemove(mounted) {
        mounted?.destroy();
      },
    });

    const progressUi = await createShadowRootUi(ctx, {
      name: "page-translation-progress-root",
      position: "modal",
      anchor: "body",
      zIndex: 2147483647,
      onMount(container) {
        if (!currentProgressComponent) {
          throw new Error("Translation progress UI component is not loaded.");
        }

        const app = mount(currentProgressComponent, {
          target: container,
          props: {
            initialProgress: initialProgressForMount,
          },
        });

        logger.info("Translation progress UI mounted", {
          href: window.location.href,
        });
        return {
          destroy() {
            void unmount(app);
          },
        };
      },
      onRemove(mounted) {
        mounted?.destroy();
      },
    });

    async function mountProgressUi(initialProgress?: TranslationProgress): Promise<void> {
      if (progressMounted) {
        return;
      }

      initialProgressForMount = initialProgress ?? null;
      await ensureProgressUiComponent();
      progressUi.mount();
      progressMounted = true;
    }

    async function syncUi(forceFresh = false): Promise<void> {
      currentUiPlan = resolveContentUiPlan(currentSettings);

      if (!currentUiPlan.showContentUi) {
        if (mounted) {
          ui.remove();
          mounted = false;
        }
        return;
      }

      if (currentUiPlan.showCompactLauncher) {
        await prepareCompactState(forceFresh);
      }

      await ensureUiComponent();

      if (mounted) {
        ui.remove();
      }

      ui.mount();
      mounted = true;
    }

    const unsubscribeProgressLazyMount = subscribeLanguageStatus((payload) => {
      if (payload.translationProgress) {
        void mountProgressUi(payload.translationProgress);
      }
    });

    if (currentUiPlan.showContentUi) {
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

      const nextUiPlan = resolveContentUiPlan(nextSettings);
      const uiPlanChanged =
        nextUiPlan.showContentUi !== currentUiPlan.showContentUi ||
        nextUiPlan.showCompactLauncher !== currentUiPlan.showCompactLauncher;
      const compactTargetChanged =
        nextUiPlan.showCompactLauncher &&
        nextSettings.defaultTargetLanguage !== currentSettings.defaultTargetLanguage;

      currentSettings = nextSettings;
      currentUiPlan = nextUiPlan;

      if (uiPlanChanged || compactTargetChanged) {
        void syncUi();
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);
    ctx.onInvalidated(() => {
      browser.storage.onChanged.removeListener(handleStorageChange);
      unsubscribeProgressLazyMount();
      if (mounted) {
        ui.remove();
      }
      if (progressMounted) {
        progressUi.remove();
      }
    });
  },
});
