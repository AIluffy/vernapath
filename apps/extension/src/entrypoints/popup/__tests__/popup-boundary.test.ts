import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const popupMainPath = fileURLToPath(new URL("../main.ts", import.meta.url));
const popupAppPath = fileURLToPath(new URL("../App.svelte", import.meta.url));
const popupLauncherPath = fileURLToPath(
  new URL("../ui/PopupLanguageLauncher.svelte", import.meta.url),
);
const productionLanguageEntryPath = fileURLToPath(
  new URL("../ui/ProductionLanguageEntry.svelte", import.meta.url),
);
const popupStatusPath = fileURLToPath(new URL("../lib/language-status.ts", import.meta.url));
const contentScriptPath = fileURLToPath(
  new URL("../../page-language.content/index.ts", import.meta.url),
);

const popupMainSource = readFileSync(popupMainPath, "utf8");
const popupAppSource = readFileSync(popupAppPath, "utf8");
const popupLauncherSource = readFileSync(popupLauncherPath, "utf8");
const productionLanguageEntrySource = readFileSync(productionLanguageEntryPath, "utf8");
const popupStatusSource = readFileSync(popupStatusPath, "utf8");
const contentScriptSource = readFileSync(contentScriptPath, "utf8");

describe("popup entrypoint boundary", () => {
  it("keeps the popup chrome compact around an SVG title, settings, and language list", () => {
    expect(popupMainSource).toContain('import "~/assets/styles/app.css"');
    expect(popupAppSource).toContain("requestLanguageResolve");
    expect(popupAppSource).toContain("isInitializing={loading}");
    expect(popupAppSource).not.toContain('requestOpenDashboard("dashboard")');
    expect(popupAppSource).toContain('requestOpenDashboard("settings")');
    expect(popupAppSource).not.toContain("LayoutDashboardIcon");
    expect(popupAppSource).toContain("popup-brand-title");
    expect(popupAppSource).toContain('<title id="popup-brand-title">VernaPath</title>');
    expect(popupAppSource).toContain("popup-title-soft-glow");
    expect(popupAppSource).toContain("popup-title-brush");
    expect(popupAppSource).not.toContain("<img");
    expect(popupAppSource).not.toContain("<circle");
    expect(popupAppSource).not.toContain('src="/icon/48.png"');
    expect(popupAppSource).not.toContain("popup-brand-mark");
    expect(popupAppSource).not.toContain("popup-title-accent");
    expect(popupAppSource).not.toContain('aria-hidden="true">V</span>');
    expect(popupAppSource).toContain("<PopupLanguageLauncher");
    expect(popupLauncherSource).not.toContain("LanguageProgressToast");
    expect(popupLauncherSource).not.toContain("toastModel={productionController.toastModel}");
    expect(popupLauncherSource).toContain("<ProductionLanguageEntry");
    expect(popupLauncherSource).toContain("popup-language-list-shell");
    expect(popupLauncherSource).toContain("popup-language-loading-scrim");
    expect(popupLauncherSource).toContain("data-initializing={isInitializing}");
    expect(popupLauncherSource).toContain("popup-language-scrim-flow");
    expect(popupLauncherSource).toContain("mask-image: linear-gradient");
    expect(popupLauncherSource).not.toContain("Checking languages");
    expect(popupLauncherSource).not.toContain("LoaderCircleIcon");
    expect(popupLauncherSource).not.toContain("当前页面阅读语言");
    expect(popupLauncherSource).not.toContain("popup-status-pill");
    expect(popupLauncherSource).not.toContain("popup-language-list-hint");
    expect(existsSync(popupLauncherPath)).toBe(true);
  });

  it("subscribes to active-tab language status through tab session storage", () => {
    expect(popupStatusSource).toContain("getActiveTab");
    expect(popupStatusSource).toContain("lastLanguageStatus");
    expect(popupStatusSource).toContain("STORAGE_ITEMS.tabSessionState.watch");
  });

  it("keeps language row status details on the right side", () => {
    expect(productionLanguageEntrySource).toContain("getOptionErrorDetail");
    expect(productionLanguageEntrySource).toContain("production-language-option-status");
    expect(productionLanguageEntrySource).toContain("data-error-detail={option.failed");
    expect(productionLanguageEntrySource).toContain('data-has-error={option.failed ? "true"');
    expect(productionLanguageEntrySource).toContain(
      '.production-language-option-status[data-has-error="true"]:hover::after',
    );
    expect(productionLanguageEntrySource).toContain("aria-label={option.failed");
    expect(productionLanguageEntrySource).toContain("AlertCircleIcon");
    expect(productionLanguageEntrySource).toContain("scrollbar-width: none");
    expect(productionLanguageEntrySource).toContain(".production-language-list::-webkit-scrollbar");
  });

  it("keeps the content script free of page UI mounting", () => {
    expect(contentScriptSource).toContain("registerContentHandlers");
    expect(contentScriptSource).not.toContain("createPageLanguageUiManager");
    expect(contentScriptSource).not.toContain("createShadowRootUi");
    expect(contentScriptSource).not.toContain("cssInjectionMode");
    expect(contentScriptSource).not.toContain("PopupLanguageLauncher");
  });
});
