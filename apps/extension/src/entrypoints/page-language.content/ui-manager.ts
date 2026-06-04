import { mount, unmount, type Component } from "svelte";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import "~/assets/styles/app.css";
import type { LanguageResolvePayload } from "~/lib/platform/messaging/protocol";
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

export interface PageLanguageUiState {
  defaultTargetLanguage?: string;
  resolvePayload: LanguageResolvePayload;
  uiPlan: ContentUiPlan;
}

export interface PageLanguageUiManager {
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
  let mounted = false;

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

  async function mountProductionUi(): Promise<void> {
    await ensureUiComponent();

    if (mounted) {
      ui.remove();
    }

    ui.mount();
    mounted = true;
  }

  function removeProductionUi(): void {
    if (!mounted) {
      return;
    }

    ui.remove();
    mounted = false;
  }

  function removeAll(): void {
    removeProductionUi();
  }

  async function sync(state: PageLanguageUiState): Promise<void> {
    currentState = state;

    if (!state.uiPlan.showContentUi) {
      removeProductionUi();
      return;
    }

    if (state.uiPlan.showProductionLauncher) {
      await mountProductionUi();
    } else {
      removeProductionUi();
    }
  }

  return {
    removeAll,
    sync,
  };
}
