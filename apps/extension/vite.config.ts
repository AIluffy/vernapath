import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite-plus";

const srcPath = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "~": srcPath,
      "~/components": fileURLToPath(new URL("./src/components", import.meta.url)),
      "~/hooks": fileURLToPath(new URL("./src/hooks", import.meta.url)),
      "~/lib": fileURLToPath(new URL("./src/lib", import.meta.url)),
    },
  },
  test: {
    setupFiles: ["./src/test/setup-browser-polyfill.ts"],
  },
});
