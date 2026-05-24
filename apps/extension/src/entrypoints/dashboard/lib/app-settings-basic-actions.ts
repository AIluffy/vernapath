import { clearRuntimeModeOverride } from "~/lib/platform/runtime/mode-manager";
import {
  setAutoSwitchToDefaultLanguage,
  setDefaultPageBehavior,
  setDefaultTargetLanguage,
  setNativeFirst,
  setShowFloatingSwitcher,
  setSourceLanguage,
  setStartupMode,
  setThemePreference,
  type DefaultPageBehavior,
  type StartupMode,
  type ThemePreference,
} from "~/lib/domains/settings/store";
import type { AppSettingsSummary } from "./app-settings-types";
import { refreshAfter } from "./app-settings-action-refresh";

export async function saveDefaultLanguage(
  defaultTargetLanguage: string,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDefaultTargetLanguage(defaultTargetLanguage);
  });
}

export async function saveSourceLanguageValue(sourceLanguage: string): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setSourceLanguage(sourceLanguage);
  });
}

export async function saveNativeFirstEnabled(nativeFirst: boolean): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setNativeFirst(nativeFirst);
  });
}

export async function saveAutoSwitchToDefaultLanguage(
  autoSwitchToDefaultLanguage: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setAutoSwitchToDefaultLanguage(autoSwitchToDefaultLanguage);
  });
}

export async function saveDefaultPageBehaviorValue(
  defaultPageBehavior: DefaultPageBehavior,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDefaultPageBehavior(defaultPageBehavior);
  });
}

export async function saveShowFloatingSwitcherValue(
  showFloatingSwitcher: boolean,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setShowFloatingSwitcher(showFloatingSwitcher);
  });
}

export async function saveThemePreferenceValue(
  themePreference: ThemePreference,
): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setThemePreference(themePreference);
  });
}

export async function saveAppStartBehavior(startupMode: StartupMode): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setStartupMode(startupMode);
    await clearRuntimeModeOverride();
  });
}
