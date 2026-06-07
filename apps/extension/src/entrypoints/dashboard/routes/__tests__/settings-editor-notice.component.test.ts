import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const settingsPagePath = fileURLToPath(new URL("../SettingsPage.svelte", import.meta.url));
const settingsControllerPath = fileURLToPath(
  new URL("../../lib/settings-page-controller.svelte.ts", import.meta.url),
);
const settingsContentPath = fileURLToPath(
  new URL("../../components/SettingsContent.svelte", import.meta.url),
);
const settingsPageSource = readFileSync(settingsPagePath, "utf8");
const settingsControllerSource = readFileSync(settingsControllerPath, "utf8");
const settingsContentSource = readFileSync(settingsContentPath, "utf8");

describe("settings editor notice", () => {
  it("passes only error notices into the settings editor notice region", () => {
    expect(settingsControllerSource).toContain(
      "let errorNotice = $state<AlertMessage | null>(null);",
    );
    expect(settingsPageSource).toContain("notice={controller.errorNotice}");
    expect(settingsControllerSource).not.toContain("notice = successMessage");
    expect(settingsControllerSource).not.toContain("errorNotice = successMessage");
    expect(settingsControllerSource).toContain("formatProviderError(error, i18n, source)");
  });

  it("keeps the editor notice region controlled by the notice prop", () => {
    expect(settingsContentSource).toContain("{#if notice}");
    expect(settingsContentSource).toContain('class="settings-editor-notice"');
    expect(settingsContentSource).toContain("<ErrorBanner");
  });

  it("keeps WASM NMT runtime errors visible instead of replacing them with provider config copy", () => {
    expect(settingsControllerSource).toContain("shouldUseRuntimeError(label)");
    expect(settingsControllerSource).toContain('label.startsWith("WASM ")');
    expect(settingsControllerSource).toContain('"wasm-nmt-registry"');
  });

  it("loads the WebLLM translation model catalog when the engines section opens", () => {
    const setActiveSectionStart = settingsControllerSource.indexOf("function setActiveSection(");
    const setActiveSectionEnd = settingsControllerSource.indexOf("\n  }\n", setActiveSectionStart);

    if (setActiveSectionStart < 0 || setActiveSectionEnd < 0) {
      throw new Error("setActiveSection implementation was not found.");
    }

    const setActiveSectionSource = settingsControllerSource.slice(
      setActiveSectionStart,
      setActiveSectionEnd,
    );

    expect(settingsControllerSource).toContain(
      'const { getWebLlmModelOptions } = await import("~/lib/domains/ai/webllm-catalog");',
    );
    expect(setActiveSectionSource).toContain('sectionId === "engines"');
    expect(setActiveSectionSource).toContain("void loadWebLlmModelOptions()");
  });
});
