import { mount, unmount, type Component } from "svelte";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import "~/assets/styles/app.css";
import type { LanguageResolvePayload } from "~/lib/platform/messaging/protocol";
import type { TranslationProgress } from "~/lib/domains/translation/types";
import { createLogger } from "~/lib/support/shared/logger";
import type { ContentUiPlan } from "./content-ui-plan";
import "./style.css";

type ContentScriptUiContext = Parameters<typeof createShadowRootUi>[0];
type ContentUiComponent = Component<{
  capability?: LanguageResolvePayload["capability"];
  entries?: LanguageResolvePayload["entries"];
  defaultTargetLanguage?: string;
  showProductionLauncher?: boolean;
}>;
type DebugUiComponent = Component<{
  capability?: LanguageResolvePayload["capability"];
  entries?: LanguageResolvePayload["entries"];
  defaultTargetLanguage?: string;
}>;
type ProgressUiComponent = Component<{
  initialProgress?: TranslationProgress | null;
}>;

export interface PageLanguageUiState {
  defaultTargetLanguage?: string;
  resolvePayload: LanguageResolvePayload;
  uiPlan: ContentUiPlan;
}

export interface PageLanguageUiManager {
  mountProgressUi(initialProgress?: TranslationProgress): Promise<void>;
  removeAll(): void;
  sync(state: PageLanguageUiState): Promise<void>;
}

const logger = createLogger("page-language.content.ui");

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

export async function createPageLanguageUiManager(
  ctx: ContentScriptUiContext,
): Promise<PageLanguageUiManager> {
  let currentState: PageLanguageUiState | null = null;
  let currentUiComponent: ContentUiComponent | null = null;
  let currentDebugUiComponent: DebugUiComponent | null = null;
  let currentProgressComponent: ProgressUiComponent | null = null;
  let initialProgressForMount: TranslationProgress | null = null;
  let mounted = false;
  let debugMounted = false;
  let progressMounted = false;

  function requireState(): PageLanguageUiState {
    if (!currentState) {
      throw new Error("Content UI state is not ready.");
    }

    return currentState;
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

  async function ensureDebugUiComponent(): Promise<void> {
    currentDebugUiComponent = await loadLazyComponent(
      currentDebugUiComponent,
      () => import("./ui/DebugFloatingLauncher.svelte"),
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

      const state = requireState();
      const app = mount(currentUiComponent, {
        target: container,
        props: {
          capability: state.resolvePayload.capability,
          entries: state.resolvePayload.entries,
          defaultTargetLanguage: state.defaultTargetLanguage,
          showProductionLauncher: state.uiPlan.showProductionLauncher,
        },
      });

      logger.info("Content UI mounted", {
        href: window.location.href,
        showProductionLauncher: state.uiPlan.showProductionLauncher,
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

  const debugUi = await createShadowRootUi(ctx, {
    name: "page-language-debug-switcher-root",
    position: "modal",
    anchor: "body",
    zIndex: 2147483647,
    isolateEvents: true,
    onMount(container) {
      if (!currentDebugUiComponent) {
        throw new Error("Debug language UI component is not loaded.");
      }

      const state = requireState();
      const app = mount(currentDebugUiComponent, {
        target: container,
        props: {
          capability: state.resolvePayload.capability,
          entries: state.resolvePayload.entries,
          defaultTargetLanguage: state.defaultTargetLanguage,
        },
      });

      logger.info("Debug content UI mounted", {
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

  async function mountProductionUi(): Promise<void> {
    await ensureUiComponent();

    if (mounted) {
      ui.remove();
    }

    ui.mount();
    mounted = true;
  }

  async function mountDebugUi(): Promise<void> {
    await ensureDebugUiComponent();

    if (debugMounted) {
      debugUi.remove();
    }

    debugUi.mount();
    debugMounted = true;
  }

  function removeProductionUi(): void {
    if (!mounted) {
      return;
    }

    ui.remove();
    mounted = false;
  }

  function removeDebugUi(): void {
    if (!debugMounted) {
      return;
    }

    debugUi.remove();
    debugMounted = false;
  }

  function removeAll(): void {
    removeProductionUi();
    removeDebugUi();

    if (progressMounted) {
      progressUi.remove();
      progressMounted = false;
    }
  }

  async function sync(state: PageLanguageUiState): Promise<void> {
    currentState = state;

    if (!state.uiPlan.showContentUi) {
      removeProductionUi();
      removeDebugUi();
      return;
    }

    if (state.uiPlan.showProductionLauncher) {
      await mountProductionUi();
    } else {
      removeProductionUi();
    }

    if (state.uiPlan.showDebugLauncher) {
      await mountDebugUi();
    } else {
      removeDebugUi();
    }
  }

  return {
    mountProgressUi,
    removeAll,
    sync,
  };
}
