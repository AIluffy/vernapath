export type {
  DefaultPageBehavior,
  DetectionStrictness,
  LocaleNormalizationStrategy,
  QualityStrategy,
  SettingsState,
  StartupMode,
  ThemePreference,
} from "~/lib/domains/settings/index";

export { DEFAULT_SETTINGS, getSettings, updateSettings } from "~/lib/domains/settings/store-core";
export * from "~/lib/domains/settings/user-settings-store";
export * from "~/lib/domains/settings/system-tuning-store";
