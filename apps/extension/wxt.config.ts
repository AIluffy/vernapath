import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type WxtViteConfig } from "wxt";
import appConfig from "./src/app.config";

const REQUIRED_PERMISSIONS = [
  "storage",
  "activeTab",
  "tabs",
  "offscreen",
  "declarativeNetRequest",
  "identity",
];
const LAZY_AI_RUNTIME_CHUNK_LIMIT_KB = 8192;

interface ViteLoggerLike {
  warn(message: string, options?: unknown): void;
}

interface ViteResolvedConfigLike {
  logger: ViteLoggerLike;
}

function isKnownBrowserRuntimeWarning(message: string): boolean {
  return (
    message.includes("has been externalized for browser compatibility") &&
    (message.includes("@browsermt/bergamot-translator") || message.includes("@mlc-ai/web-llm"))
  );
}

function suppressKnownBrowserRuntimeWarnings() {
  return {
    name: "suppress-known-browser-runtime-warnings",
    configResolved(config: ViteResolvedConfigLike) {
      const originalWarn = config.logger.warn.bind(config.logger);
      config.logger.warn = (message, options) => {
        if (isKnownBrowserRuntimeWarning(message)) {
          return;
        }

        originalWarn(message, options);
      };
    },
  };
}

function createManualChunks(id: string): string | undefined {
  if (id.includes("@browsermt/bergamot-translator")) {
    return "runtime-bergamot";
  }

  if (id.includes("@browser-ai/web-llm") || id.includes("@mlc-ai/web-llm")) {
    return "runtime-webllm";
  }

  return undefined;
}

function canSplitEntrypointGroup(entrypoints: readonly { type: string }[]): boolean {
  return entrypoints.every(
    (entrypoint) =>
      entrypoint.type !== "background" &&
      entrypoint.type !== "content-script" &&
      entrypoint.type !== "unlisted-script" &&
      !entrypoint.type.endsWith("style"),
  );
}

const extensionViteConfig = (): WxtViteConfig => ({
  plugins: [tailwindcss(), suppressKnownBrowserRuntimeWarnings()] as NonNullable<
    WxtViteConfig["plugins"]
  >,
  build: {
    chunkSizeWarningLimit: LAZY_AI_RUNTIME_CHUNK_LIMIT_KB,
  },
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
    name: "__MSG_extName__",
    short_name: "__MSG_extShortName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    version: appConfig.version,
    action: {
      default_title: "__MSG_extActionTitle__",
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
  hooks: {
    "vite:build:extendConfig": (entrypoints, viteConfig) => {
      if (!canSplitEntrypointGroup(entrypoints)) {
        return;
      }

      const output = viteConfig.build?.rollupOptions?.output;
      if (Array.isArray(output)) {
        return;
      }

      viteConfig.build ??= {};
      viteConfig.build.rollupOptions ??= {};
      viteConfig.build.rollupOptions.output = {
        ...(typeof output === "object" ? output : {}),
        manualChunks: createManualChunks,
      };
    },
  },
});
