import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const dashboardRoot = resolve(__dirname, "../../");

function readDashboardFile(path: string): string {
  return readFileSync(resolve(dashboardRoot, path), "utf8");
}

describe("dashboard platform boundary", () => {
  it("keeps dashboard Svelte routes free of direct storage item imports", () => {
    for (const path of [
      "App.svelte",
      "routes/SettingsPage.svelte",
      "routes/DashboardPage.svelte",
    ]) {
      expect(readDashboardFile(path)).not.toContain("STORAGE_ITEMS");
      expect(readDashboardFile(path)).not.toContain("~/lib/platform/storage/items");
    }
  });
});
