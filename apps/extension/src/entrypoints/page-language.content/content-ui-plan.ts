import type { SettingsState } from "~/lib/domains/settings/store";

export interface ContentUiPlan {
  showDebugLauncher: boolean;
  showContentUi: boolean;
  showProductionLauncher: boolean;
}

export function resolveContentUiPlan(
  settings: Pick<SettingsState, "debug" | "showFloatingSwitcher">,
): ContentUiPlan {
  if (!settings.showFloatingSwitcher) {
    return {
      showDebugLauncher: false,
      showContentUi: false,
      showProductionLauncher: false,
    };
  }

  return {
    showDebugLauncher: settings.debug,
    showContentUi: true,
    showProductionLauncher: true,
  };
}
