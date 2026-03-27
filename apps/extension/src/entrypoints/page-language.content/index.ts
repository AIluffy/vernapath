import { mount, unmount } from "svelte";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import "~/modules/ui/app.css";
import { hydrateCapabilityCache } from "~/modules/language/capability-cache";
import { hydrateRecipeCache } from "~/modules/language/recipe-cache";
import { registerContentHandlers } from "~/modules/messaging/content-handlers";
import { requestLanguageResolve } from "~/modules/messaging/rpc";
import { createLogger } from "~/modules/shared/logger";
import { getSettings } from "~/modules/storage/settings";
import "./style.css";
import LanguageSwitcher from "./ui/LanguageSwitcher.svelte";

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
        const app = mount(LanguageSwitcher, {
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
