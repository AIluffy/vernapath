import type { ExtensionSettings } from "~/lib/platform/storage/settings";

export interface ContentUiPlan {
  showContentUi: boolean;
  showCompactLauncher: boolean;
  showDebugLauncher: boolean;
  debugLauncherPlacement: "fixed-resident" | "hidden";
}

export function resolveContentUiPlan(
  settings: Pick<ExtensionSettings, "showFloatingSwitcher" | "debug">,
): ContentUiPlan {
  if (!settings.showFloatingSwitcher) {
    return {
      showContentUi: false,
      showCompactLauncher: false,
      showDebugLauncher: false,
      debugLauncherPlacement: "hidden",
    };
  }

  return {
    showContentUi: true,
    showCompactLauncher: !settings.debug,
    showDebugLauncher: true,
    debugLauncherPlacement: "fixed-resident",
  };
}
