import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type WxtViteConfig } from "wxt";
import appConfig from "./src/app.config";

const REQUIRED_PERMISSIONS = ["storage", "activeTab", "tabs", "offscreen", "declarativeNetRequest"];

const extensionViteConfig = (): WxtViteConfig => ({
  plugins: tailwindcss() as NonNullable<WxtViteConfig["plugins"]>,
});

export default defineConfig({
  srcDir: "src",
  manifestVersion: 3,
  modules: ["@wxt-dev/module-svelte"],
  vite: extensionViteConfig,
  webExt: {
    chromiumArgs: ["https://doc.rust-lang.org/book/foreword.html"],
  },
  manifest: {
    name: appConfig.name,
    short_name: appConfig.shortName,
    description: appConfig.description,
    version: appConfig.version,
    action: {
      default_title: appConfig.shortName,
    },
    permissions: REQUIRED_PERMISSIONS,
    optional_permissions: ["scripting"],
    // The extension currently injects a lightweight content script on arbitrary pages
    // so it can discover native language menus deterministically before deciding whether
    // to stay native or fall back to translation. This still requires broad host access.
    host_permissions: ["<all_urls>"],
    // Keep web accessible resources implicit and minimal. Only WXT-generated assets needed
    // by the content UI and extension pages are exposed.
    icons: {
      "16": "/icon/16.png",
      "32": "/icon/32.png",
      "48": "/icon/48.png",
      "96": "/icon/96.png",
      "128": "/icon/128.png",
    },
    options_ui: {
      page: "options.html",
      open_in_tab: true,
    },
  },
});
