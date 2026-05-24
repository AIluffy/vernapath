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

  const showProductionLauncher = settings.defaultPageBehavior !== "manual-only";
  const showDebugLauncher = settings.debug;

  return {
    showDebugLauncher,
    showContentUi: showProductionLauncher || showDebugLauncher,
    showProductionLauncher,
  };
}
