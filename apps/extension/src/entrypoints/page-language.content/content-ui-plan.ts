import type { SettingsState } from "~/lib/domains/settings/store";

export interface ContentUiPlan {
  showDebugLauncher: boolean;
  showContentUi: boolean;
  showProductionLauncher: boolean;
}

export function resolveContentUiPlan(
  settings: Pick<SettingsState, "debug" | "defaultPageBehavior" | "showFloatingSwitcher">,
): ContentUiPlan {
  if (!settings.showFloatingSwitcher) {
    return {
      showDebugLauncher: false,
      showContentUi: false,
      showProductionLauncher: false,
    };
  }

  // Manual-only disables proactive behavior; the user-controlled launcher stays available.
  const showProductionLauncher = true;
  const showDebugLauncher = settings.debug;

  return {
    showDebugLauncher,
    showContentUi: showProductionLauncher || showDebugLauncher,
    showProductionLauncher,
  };
}
