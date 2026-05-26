import { describe, expect, it } from "vite-plus/test";

import {
  ADVANCED_SETTINGS_SECTIONS,
  BASIC_SETTINGS_SECTION,
  DEFAULT_SETTINGS_MODE,
  SETTINGS_MODES,
} from "../../settings-sections";

describe("settings section metadata", () => {
  it("defaults settings to the Basic product surface", () => {
    expect(DEFAULT_SETTINGS_MODE).toBe("basic");
    expect(SETTINGS_MODES.map((mode) => mode.id)).toEqual(["basic", "advanced"]);
    expect(BASIC_SETTINGS_SECTION.title).toBe("Basic Settings");
  });

  it("keeps Advanced grouped around the expert console capabilities", () => {
    expect(ADVANCED_SETTINGS_SECTIONS.map((section) => section.label)).toEqual([
      "Translation Engines",
      "Cache & Runtime",
      "Diagnostics",
    ]);
    expect(ADVANCED_SETTINGS_SECTIONS.map((section) => section.id)).not.toContain("webllm");
  });

  it("keeps Basic metadata free of implementation terminology", () => {
    const basicCopy = [
      BASIC_SETTINGS_SECTION.label,
      BASIC_SETTINGS_SECTION.eyebrow,
      BASIC_SETTINGS_SECTION.title,
      BASIC_SETTINGS_SECTION.description,
    ].join(" ");

    expect(basicCopy).not.toMatch(
      /nativeFirst|fallback provider|provider config|WebLLM|WASM NMT|Ollama|cache key|diagnostics|runtime state/i,
    );
  });
});
