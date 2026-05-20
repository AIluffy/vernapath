import type { ExtensionSettings } from "~/lib/platform/storage/settings";

export interface ContentUiPlan {
  showContentUi: boolean;
  showCompactLauncher: boolean;
}

export function resolveContentUiPlan(
  settings: Pick<ExtensionSettings, "showFloatingSwitcher">,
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
