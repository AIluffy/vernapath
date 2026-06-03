import type { SettingsActionGroupContext } from "./settings-action-group-context";

export function createBasicSettingsActionGroup({
  bindAction,
  dependencies,
}: SettingsActionGroupContext) {
  const { actions } = dependencies;

  return {
    onDefaultLanguageChange: bindAction(
      "Default language",
      actions.saveDefaultLanguage,
      "Default language updated.",
    ),
    onSourceLanguageChange: bindAction(
      "Source language",
      actions.saveSourceLanguageValue,
      "Source language updated.",
    ),
    onShowPageLanguageButtonChange: bindAction(
      "Page language button",
      actions.saveShowFloatingSwitcherValue,
      "Page language button preference updated.",
    ),
    onDefaultPageBehaviorChange: bindAction(
      "Page language offer",
      actions.saveDefaultPageBehaviorValue,
      "Page language offer updated.",
    ),
    onUseSiteLanguageWhenAvailableChange: bindAction(
      "Site language",
      actions.saveNativeFirstEnabled,
      "Site language preference updated.",
    ),
    onTranslationEngineChange: bindAction(
      "Translation engine",
      actions.saveSelectedFallbackProviderValue,
      "Translation engine updated.",
    ),
    onAskBeforeRemoteProvidersChange: bindAction(
      "Remote confirmation",
      actions.saveAutoFallbackValue,
      "Remote confirmation preference updated.",
    ),
  };
}

export function createGeneralSettingsActionGroup({
  bindAction,
  dependencies,
}: SettingsActionGroupContext) {
  const { actions } = dependencies;

  return {
    onDefaultLanguageChange: bindAction(
      "Default language",
      actions.saveDefaultLanguage,
      "Default language updated.",
    ),
    onThemeChange: bindAction(
      "Theme",
      actions.saveThemePreferenceValue,
      "Theme preference updated.",
    ),
    onStartupModeChange: bindAction(
      "App start behavior",
      actions.saveAppStartBehavior,
      "Startup behavior updated.",
    ),
    onNativeFirstChange: bindAction(
      "Site language first",
      actions.saveNativeFirstEnabled,
      "Site language preference updated.",
    ),
    onAutoSwitchChange: bindAction(
      "Auto switch",
      actions.saveAutoSwitchToDefaultLanguage,
      "Auto switch preference updated.",
    ),
  };
}
