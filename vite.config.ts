import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite-plus";

const extensionSrcPath = fileURLToPath(new URL("./apps/extension/src", import.meta.url));
const ignoredToolingPaths = [
  "node_modules/**",
  "reference/**",
  "apps/extension/.output/**",
  "apps/extension/public/vendor/**",
];

export default defineConfig({
  resolve: {
    alias: {
      "~": extensionSrcPath,
      "~/components": fileURLToPath(new URL("./apps/extension/src/components", import.meta.url)),
      "~/hooks": fileURLToPath(new URL("./apps/extension/src/hooks", import.meta.url)),
      "~/lib": fileURLToPath(new URL("./apps/extension/src/lib", import.meta.url)),
    },
  },
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: ignoredToolingPaths,
  },
  lint: { ignorePatterns: ignoredToolingPaths, options: { typeAware: true, typeCheck: true } },
  test: {
    include: ["apps/extension/src/**/*.{test,spec}.ts"],
    exclude: ignoredToolingPaths,
  },
});
