import { describe, expect, it } from "vite-plus/test";

import { createDashboardTranslator, resolveDashboardLocale } from "../dashboard-i18n";

describe("dashboard i18n", () => {
  it("resolves the dashboard locale from the selected target language", () => {
    expect(resolveDashboardLocale("zh-CN")).toBe("zh-CN");
    expect(resolveDashboardLocale("zh-Hans")).toBe("zh-CN");
    expect(resolveDashboardLocale("en-US")).toBe("en");
    expect(resolveDashboardLocale("pt-BR")).toBe("en");
    expect(resolveDashboardLocale("")).toBe("en");
  });

  it("translates labels and interpolates values", () => {
    const zh = createDashboardTranslator("zh-CN");

    expect(zh.t("dashboard.action.switchTo", { language: "简体中文" })).toBe("切换到简体中文");
    expect(zh.t("settings.content.sectionMeta", { index: 2, count: 5 })).toBe("第 2 / 5 节");
  });

  it("falls back safely when a key is missing", () => {
    const ja = createDashboardTranslator("ja");

    expect(ja.t("settings.readiness.environmentIssues", { count: 2 })).toBe(
      "2 件の環境問題に対応が必要です",
    );
    expect(ja.t("missing.dashboard.key" as never)).toBe("missing.dashboard.key");
  });

  it("returns localized language names for the configured language set", () => {
    const de = createDashboardTranslator("de");

    expect(de.languageLabel("zh-CN")).toBe("Vereinfachtes Chinesisch");
    expect(de.languageLabel("auto")).toBe("Automatisch erkennen");
  });
});
