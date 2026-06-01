import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const settingsPagePath = fileURLToPath(new URL("../SettingsPage.svelte", import.meta.url));
const settingsContentPath = fileURLToPath(
  new URL("../../components/SettingsContent.svelte", import.meta.url),
);
const settingsPageSource = readFileSync(settingsPagePath, "utf8");
const settingsContentSource = readFileSync(settingsContentPath, "utf8");

describe("settings editor notice", () => {
  it("passes only error notices into the settings editor notice region", () => {
    expect(settingsPageSource).toContain('let errorNotice = $state("");');
    expect(settingsPageSource).toContain("notice={errorNotice}");
    expect(settingsPageSource).not.toContain("notice = successMessage");
    expect(settingsPageSource).not.toContain("errorNotice = successMessage");
  });

  it("keeps the editor notice region controlled by the notice prop", () => {
    expect(settingsContentSource).toContain("{#if notice}");
    expect(settingsContentSource).toContain('class="settings-editor-notice"');
  });

  it("keeps WASM NMT runtime errors visible instead of replacing them with provider config copy", () => {
    expect(settingsPageSource).toContain("shouldUseRawEngineError(label)");
    expect(settingsPageSource).toContain('label.startsWith("WASM ")');
  });

  it("loads the WebLLM translation model catalog when the engines section opens", () => {
    const setActiveSectionStart = settingsPageSource.indexOf("function setActiveSection(");
    const setActiveSectionEnd = settingsPageSource.indexOf("\n  }\n", setActiveSectionStart);

    if (setActiveSectionStart < 0 || setActiveSectionEnd < 0) {
      throw new Error("setActiveSection implementation was not found.");
    }

    const setActiveSectionSource = settingsPageSource.slice(
      setActiveSectionStart,
      setActiveSectionEnd,
    );

    expect(settingsPageSource).toContain(
      'const { getWebLlmModelOptions } = await import("~/lib/domains/ai/webllm-catalog");',
    );
    expect(setActiveSectionSource).toContain('sectionId === "engines"');
    expect(setActiveSectionSource).toContain("void loadWebLlmModelOptions()");
  });
});
