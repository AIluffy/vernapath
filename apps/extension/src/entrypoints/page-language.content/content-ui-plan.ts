import type { SettingsState } from "~/lib/domains/settings/store";

export interface ContentUiPlan {
  showContentUi: boolean;
  showCompactLauncher: boolean;
}

export function resolveContentUiPlan(
  settings: Pick<SettingsState, "showFloatingSwitcher">,
): ContentUiPlan {
  if (!settings.showFloatingSwitcher) {
    return {
      showContentUi: false,
      showCompactLauncher: false,
    };
  }

  return {
    showContentUi: true,
    showCompactLauncher: true,
  };
}
