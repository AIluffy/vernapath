import { describe, expect, it } from "vite-plus/test";

import { createDashboardTranslator } from "../dashboard-i18n";
import {
  DEFAULT_SETTINGS_SECTION_ID,
  SETTINGS_SECTIONS,
  getSettingsSections,
} from "../../settings-sections";

describe("settings section metadata", () => {
  it("defaults settings to the General product surface", () => {
    expect(DEFAULT_SETTINGS_SECTION_ID).toBe("general");
    expect(SETTINGS_SECTIONS.map((section) => section.id)).toEqual([
      "general",
      "translation-strategy",
      "engines",
      "cache-runtime",
      "diagnostics",
    ]);
  });

  it("keeps settings grouped around user-facing categories", () => {
    expect(SETTINGS_SECTIONS.map((section) => section.label)).toEqual([
      "General",
      "Translation Strategy",
      "Engines",
      "Cache & Runtime",
      "Diagnostics",
    ]);
    expect(SETTINGS_SECTIONS.map((section) => section.id)).not.toContain("webllm");
  });

  it("keeps section ids stable while localizing visible metadata", () => {
    const english = getSettingsSections(createDashboardTranslator("en"));
    const chinese = getSettingsSections(createDashboardTranslator("zh-CN"));

    expect(chinese.map((section) => section.id)).toEqual(english.map((section) => section.id));
    expect(chinese[0]).toEqual(
      expect.objectContaining({
        id: "general",
        label: "通用",
        title: "通用",
      }),
    );
    expect(chinese[0]?.description).not.toBe(english[0]?.description);
  });

  it("keeps General metadata free of implementation terminology", () => {
    const general = SETTINGS_SECTIONS.find((section) => section.id === "general");
    expect(general).toBeDefined();

    const generalCopy = [
      general?.label,
      general?.eyebrow,
      general?.title,
      general?.description,
    ].join(" ");

    expect(generalCopy).not.toMatch(
      /nativeFirst|fallback provider|provider config|WebLLM|WASM NMT|Ollama|cache key|diagnostics|runtime state/i,
    );
  });
});
