import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const currentDir = dirname(fileURLToPath(import.meta.url));
const componentPath = resolve(currentDir, "../DebugPanelLauncher.svelte");

describe("DebugPanelLauncher", () => {
  it("keeps sheet content inside the shadow-root UI instead of portaling to the host page", () => {
    const source = readFileSync(componentPath, "utf8");

    expect(source).toContain("portalProps={{ disabled: true }}");
  });
});
