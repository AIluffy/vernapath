import { clearRuntimeModeOverride } from "~/lib/platform/runtime/mode-manager";
import {
  setAutoSwitchToDefaultLanguage,
  setDefaultMode,
  setDefaultPageBehavior,
  setDefaultTargetLanguage,
  setNativeFirst,
  setShowFloatingSwitcher,
  setSourceLanguage,
  setStartupMode,
  setThemePreference,
  updateSettings,
  type DefaultMode,
  type DefaultPageBehavior,
  type StartupMode,
  type ThemePreference,
} from "~/lib/platform/storage/settings";
import { setLightweightMode } from "~/lib/platform/storage/state";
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

export async function applyModePreset(defaultMode: DefaultMode): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setDefaultMode(defaultMode);

    if (defaultMode === "lite") {
      await updateSettings({
        startupMode: "lite",
        fallbackTranslation: {
          mode: "strict-selected-provider",
        },
      });
      await setLightweightMode(true);
    } else if (defaultMode === "balanced") {
      await updateSettings({
        startupMode: "auto",
        fallbackTranslation: {
          mode: "auto-fallback",
        },
      });
      await setLightweightMode(false);
    } else {
      await updateSettings({
        startupMode: "enhanced",
        fallbackTranslation: {
          mode: "auto-fallback",
        },
      });
      await setLightweightMode(false);
    }

    await clearRuntimeModeOverride();
  });
}

export async function saveAppStartBehavior(startupMode: StartupMode): Promise<AppSettingsSummary> {
  return refreshAfter(async () => {
    await setStartupMode(startupMode);
    await clearRuntimeModeOverride();
  });
}
