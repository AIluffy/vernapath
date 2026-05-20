import appConfig from "~/app.config";
import { normalizeDebugActionIds } from "~/lib/support/debug/actions";
import {
  DEFAULT_FALLBACK_TRANSLATION_SETTINGS,
  normalizeFallbackTranslationSettings,
} from "~/lib/domains/translation/selection";
import type { ThemePreference, UserSettings } from "./types";

export function normalizeThemePreference(value: string | undefined): ThemePreference {
  if (value === "light" || value === "dark") {
    return value;
  }

  return "system";
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  themePreference: "system",
  sourceLanguage: appConfig.defaultSourceLanguage,
  defaultTargetLanguage: appConfig.defaultTargetLanguage,
  defaultMode: "balanced",
  nativeFirst: false,
  autoSwitchToDefaultLanguage: true,
  defaultPageBehavior: "unavailable-only",
  showFloatingSwitcher: true,
  disabledRecipeHosts: [],
  debug: false,
  debugEnabledActions: [],
  fallbackTranslation: DEFAULT_FALLBACK_TRANSLATION_SETTINGS,
};

export function normalizeUserSettings(
  storedSettings: Partial<UserSettings> | undefined,
): UserSettings {
  const merged = {
    ...DEFAULT_USER_SETTINGS,
    ...storedSettings,
  } satisfies UserSettings;

  return {
    ...merged,
    themePreference: normalizeThemePreference(merged.themePreference),
    debugEnabledActions: normalizeDebugActionIds(merged.debugEnabledActions),
    fallbackTranslation: normalizeFallbackTranslationSettings(storedSettings?.fallbackTranslation),
  };
}
