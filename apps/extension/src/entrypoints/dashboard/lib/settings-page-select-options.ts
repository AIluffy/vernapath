import type { SearchableSelectOption } from "../components/controls/SearchableSelect.types";
import {
  COMMON_LANGUAGE_OPTIONS,
  START_BEHAVIOR_OPTIONS,
  THEME_OPTIONS,
} from "./app-settings-summary";
import type { DashboardTranslator } from "./dashboard-i18n";

export function createThemeOptions(i18n: DashboardTranslator): SearchableSelectOption[] {
  return THEME_OPTIONS.map((option) => ({
    value: option.value,
    label: i18n.t(
      option.value === "system"
        ? "settings.option.theme.system"
        : option.value === "light"
          ? "settings.option.theme.light"
          : "settings.option.theme.dark",
    ),
    keywords:
      option.value === "system" ? ["auto", "os", "appearance"] : [option.value, "appearance"],
  }));
}

export function createStartupBehaviorOptions(i18n: DashboardTranslator): SearchableSelectOption[] {
  return START_BEHAVIOR_OPTIONS.map((option) => ({
    value: option.value,
    label: i18n.t(
      option.value === "lite"
        ? "settings.option.startup.lite"
        : option.value === "auto"
          ? "settings.option.startup.auto"
          : "settings.option.startup.enhanced",
    ),
    keywords:
      option.value === "lite"
        ? ["minimal", "lightweight"]
        : option.value === "auto"
          ? ["adaptive", "balanced"]
          : ["eager", "warmup", "quality"],
  }));
}

export function createDetectionOptions(i18n: DashboardTranslator): SearchableSelectOption[] {
  return [
    {
      value: "relaxed",
      label: i18n.t("settings.option.detection.relaxed"),
      keywords: ["faster", "lenient"],
    },
    {
      value: "balanced",
      label: i18n.t("settings.option.detection.balanced"),
      keywords: ["default", "recommended"],
    },
    {
      value: "strict",
      label: i18n.t("settings.option.detection.strict"),
      keywords: ["conservative", "careful"],
    },
  ];
}

export function createNormalizationOptions(i18n: DashboardTranslator): SearchableSelectOption[] {
  return [
    {
      value: "smart",
      label: i18n.t("settings.option.normalization.smart"),
      keywords: ["recommended", "normalized"],
    },
    {
      value: "exact",
      label: i18n.t("settings.option.normalization.exact"),
      keywords: ["strict", "full locale"],
    },
    {
      value: "base-locale",
      label: i18n.t("settings.option.normalization.base"),
      keywords: ["language only", "variants"],
    },
  ];
}

export function createDefaultPageBehaviorOptions(
  i18n: DashboardTranslator,
): SearchableSelectOption[] {
  return [
    {
      value: "unavailable-only",
      label: i18n.t("settings.option.behavior.unavailable"),
      keywords: ["recommended", "native-first"],
    },
    {
      value: "ask-first",
      label: i18n.t("settings.option.behavior.ask"),
      keywords: ["confirm", "prompt"],
    },
    {
      value: "always-switch",
      label: i18n.t("settings.option.behavior.always"),
      keywords: ["automatic", "aggressive"],
    },
    {
      value: "manual-only",
      label: i18n.t("settings.option.behavior.manual"),
      keywords: ["never auto", "hands-on"],
    },
  ];
}

export function getLocalizedCommonLanguageOptions(
  i18n: DashboardTranslator,
): Array<{ code: string; label: string }> {
  return COMMON_LANGUAGE_OPTIONS.map((option) => ({
    code: option.code,
    label: i18n.languageLabel(option.code),
  }));
}
