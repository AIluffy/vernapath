import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const pageLanguageLauncherPath = fileURLToPath(
  new URL("../PageLanguageLauncher.svelte", import.meta.url),
);
const debugFloatingLauncherPath = fileURLToPath(
  new URL("../DebugFloatingLauncher.svelte", import.meta.url),
);
const floatingLauncherPath = fileURLToPath(new URL("../FloatingLauncher.svelte", import.meta.url));
const pageTranslationProgressPath = fileURLToPath(
  new URL("../PageTranslationProgress.svelte", import.meta.url),
);
const languageProgressToastPath = fileURLToPath(
  new URL("../LanguageProgressToast.svelte", import.meta.url),
);
const contentScriptPath = fileURLToPath(new URL("../../index.ts", import.meta.url));
const uiManagerPath = fileURLToPath(new URL("../../ui-manager.ts", import.meta.url));

const pageLanguageLauncherSource = readFileSync(pageLanguageLauncherPath, "utf8");
const languageProgressToastSource = readFileSync(languageProgressToastPath, "utf8");
const contentScriptSource = readFileSync(contentScriptPath, "utf8");
const uiManagerSource = readFileSync(uiManagerPath, "utf8");

describe("page language launcher boundary", () => {
  it("mounts only the production launcher root from the content UI manager", () => {
    expect(uiManagerSource).toContain('name: "page-language-switcher-root"');
    expect(uiManagerSource).not.toContain("page-language-debug-switcher-root");
    expect(uiManagerSource).not.toContain("page-translation-progress-root");
    expect(uiManagerSource).not.toContain("DebugFloatingLauncher");
    expect(uiManagerSource).not.toContain("PageTranslationProgress");
    expect(uiManagerSource).not.toContain("mountProgressUi");
  });

  it("does not lazy-mount a standalone page translation progress UI", () => {
    expect(contentScriptSource).not.toContain("mountProgressUi");
    expect(contentScriptSource).not.toContain("subscribeLanguageStatus((payload) =>");
    expect(existsSync(pageTranslationProgressPath)).toBe(false);
  });

  it("keeps the removed debug floating panel out of the production launcher source boundary", () => {
    expect(pageLanguageLauncherSource).not.toContain("./FloatingLauncher.svelte");
    expect(pageLanguageLauncherSource).not.toContain("<FloatingLauncher");
    expect(existsSync(debugFloatingLauncherPath)).toBe(false);
    expect(existsSync(floatingLauncherPath)).toBe(false);
  });

  it("keeps toast timeout handles outside reactive state", () => {
    expect(languageProgressToastSource).not.toContain(
      "clearTimer = $state<ReturnType<typeof setTimeout> | null>(null)",
    );
    expect(languageProgressToastSource).toContain("return clearToastTimer;");
  });
});
