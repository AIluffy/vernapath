import { mount, unmount } from "svelte";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import "~/assets/styles/app.css";
import { hydrateCapabilityCache } from "~/lib/language/capability-cache";
import { hydrateRecipeCache } from "~/lib/language/recipe-cache";
import { registerContentHandlers } from "~/lib/messaging/content-handlers";
import { requestLanguageResolve } from "~/lib/messaging/rpc";
import { createLogger } from "~/lib/shared/logger";
import { getSettings } from "~/lib/storage/settings";
import "./style.css";
import FloatingLauncher from "./ui/FloatingLauncher.svelte";

const logger = createLogger("page-language.content");

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",
  cssInjectionMode: "ui",
  async main(ctx) {
    registerContentHandlers();
    const settings = await getSettings();
    if (settings.recipeCacheEnabled) {
      await Promise.all([
        hydrateCapabilityCache(window.location.href),
        hydrateRecipeCache(window.location.href),
      ]);
    }
    const initialState = await requestLanguageResolve();

    const ui = await createShadowRootUi(ctx, {
      name: "page-language-switcher-root",
      position: "inline",
      anchor: "body",
      isolateEvents: true,
      onMount(container) {
        const app = mount(FloatingLauncher, {
          target: container,
          props: {
            capability: initialState.capability,
            entries: initialState.entries,
          },
        });

        logger.info("Content UI mounted", { href: window.location.href });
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

    ui.mount();
    ctx.onInvalidated(() => ui.remove());
  },
});
