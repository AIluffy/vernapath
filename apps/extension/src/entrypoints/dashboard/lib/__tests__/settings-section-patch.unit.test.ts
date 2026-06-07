import { describe, expect, it } from "vite-plus/test";

import { applySettingsSectionPatch } from "../settings-page-model";

describe("settings section patch", () => {
  it("filters unrelated fields when applying a section patch", () => {
    const next = applySettingsSectionPatch(
      {
        defaultTargetLanguage: "en",
        themePreference: "system",
        startupMode: "auto",
        nativeFirst: true,
        autoSwitchToDefaultLanguage: true,
        cacheEnabled: true,
      } as any,
      "general",
      {
        defaultTargetLanguage: "zh-CN",
        cacheEnabled: false,
      } as any,
    );

    expect(next.defaultTargetLanguage).toBe("zh-CN");
    expect(next.cacheEnabled).toBe(true);
  });
});
