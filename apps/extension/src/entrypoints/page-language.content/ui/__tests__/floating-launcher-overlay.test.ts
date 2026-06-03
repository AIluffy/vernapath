import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";
import { resolvePageTranslationProgressTopOffset } from "../progress-overlay";

const floatingLauncherPath = fileURLToPath(new URL("../FloatingLauncher.svelte", import.meta.url));
const pageLanguageLauncherPath = fileURLToPath(
  new URL("../PageLanguageLauncher.svelte", import.meta.url),
);
const debugFloatingLauncherPath = fileURLToPath(
  new URL("../DebugFloatingLauncher.svelte", import.meta.url),
);
const pageTranslationProgressPath = fileURLToPath(
  new URL("../PageTranslationProgress.svelte", import.meta.url),
);
const languageProgressToastPath = fileURLToPath(
  new URL("../LanguageProgressToast.svelte", import.meta.url),
);
const contentScriptPath = fileURLToPath(new URL("../../index.ts", import.meta.url));
const uiManagerPath = fileURLToPath(new URL("../../ui-manager.ts", import.meta.url));

const floatingLauncherSource = readFileSync(floatingLauncherPath, "utf8");
const pageLanguageLauncherSource = readFileSync(pageLanguageLauncherPath, "utf8");
const languageProgressToastSource = readFileSync(languageProgressToastPath, "utf8");
const contentScriptSource = readFileSync(contentScriptPath, "utf8");
const uiManagerSource = readFileSync(uiManagerPath, "utf8");

function getCssRule(source: string, selector: string): string {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(`${escapedSelector}\\s*\\{(?<body>[\\s\\S]*?)\\n\\s*\\}`));

  return match?.groups?.body ?? "";
}

describe("floating launcher overlay layers", () => {
  it("injects page translation progress through a root separate from the switcher", () => {
    expect(uiManagerSource).toContain('name: "page-language-switcher-root"');
    expect(uiManagerSource).toContain('name: "page-translation-progress-root"');
    expect(uiManagerSource).toContain('import("./ui/PageTranslationProgress.svelte")');
    expect(uiManagerSource).toContain("mountProgressUi");
    expect(contentScriptSource).toContain("subscribeLanguageStatus((payload) =>");
    expect(contentScriptSource).toContain("if (payload.translationProgress)");
    expect(contentScriptSource).toContain(
      "void uiManager.mountProgressUi(payload.translationProgress);",
    );
  });

  it("keeps page translation progress pinned above page content", () => {
    expect(existsSync(pageTranslationProgressPath)).toBe(true);

    const pageTranslationProgressSource = existsSync(pageTranslationProgressPath)
      ? readFileSync(pageTranslationProgressPath, "utf8")
      : "";
    const rule = getCssRule(pageTranslationProgressSource, ".page-translation-progress-ring");

    expect(rule).toContain("position: fixed;");
    expect(rule).toContain(
      "top: calc(var(--page-translation-progress-top-offset, 0px) + 0.75rem);",
    );
    expect(rule).toContain("right: 0.75rem;");
    expect(rule).toContain("z-index: 2147483647;");
    expect(rule).toContain("isolation: isolate;");
    expect(rule).toContain("pointer-events: none;");
  });

  it("does not keep translation progress rendering inside the floating launcher", () => {
    expect(floatingLauncherSource).not.toContain("page-translation-progress-ring");
    expect(floatingLauncherSource).not.toContain("translationProgress");
  });

  it("keeps the debug floating panel out of the production launcher source boundary", () => {
    expect(pageLanguageLauncherSource).not.toContain("./FloatingLauncher.svelte");
    expect(pageLanguageLauncherSource).not.toContain("<FloatingLauncher");
    expect(existsSync(debugFloatingLauncherPath)).toBe(true);
    expect(uiManagerSource).toContain('import("./ui/DebugFloatingLauncher.svelte")');
    expect(uiManagerSource).toContain("showDebugLauncher");
    expect(uiManagerSource).toContain("mountDebugUi");
  });

  it("offsets progress below a sticky top navbar near the right edge", () => {
    expect(
      resolvePageTranslationProgressTopOffset(
        [
          {
            bottom: 51,
            height: 51,
            left: 67,
            localName: "div",
            position: "sticky",
            right: 944,
            top: 0,
            visible: true,
            width: 877,
          },
        ],
        944,
      ),
    ).toBe(51);

    expect(
      resolvePageTranslationProgressTopOffset(
        [
          {
            bottom: 51,
            height: 51,
            left: 0,
            localName: "page-translation-progress-root",
            position: "relative",
            right: 0,
            top: 0,
            visible: true,
            width: 0,
          },
        ],
        944,
      ),
    ).toBe(0);
  });

  it("keeps toast timeout handles outside reactive state", () => {
    expect(languageProgressToastSource).not.toContain(
      "clearTimer = $state<ReturnType<typeof setTimeout> | null>(null)",
    );
    expect(languageProgressToastSource).toContain("return clearToastTimer;");
  });
});
