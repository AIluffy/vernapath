export type {
  DefaultMode,
  DefaultPageBehavior,
  DetectionStrictness,
  LocaleNormalizationStrategy,
  QualityStrategy,
  SettingsState,
  StartupMode,
  SystemTuning,
  ThemePreference,
  UserSettings,
} from "~/lib/domains/settings/index";

export {
  DEFAULT_SETTINGS,
  getSettings,
  getSystemTuning,
  getUserSettings,
  resetSettings,
  updateSettings,
} from "~/lib/domains/settings/store-core";
export * from "~/lib/domains/settings/user-settings-store";
export * from "~/lib/domains/settings/system-tuning-store";
