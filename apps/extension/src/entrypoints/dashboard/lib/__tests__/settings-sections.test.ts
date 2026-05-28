import { describe, expect, it } from "vite-plus/test";

import { DEFAULT_SETTINGS_SECTION_ID, SETTINGS_SECTIONS } from "../../settings-sections";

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
