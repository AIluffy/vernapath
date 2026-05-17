import { describe, expect, it } from "vite-plus/test";
import { resolveContentUiPlan } from "../content-ui-plan";

describe("content UI plan", () => {
  it("hides both launchers when the floating switcher is disabled", () => {
    expect(
      resolveContentUiPlan({
        showFloatingSwitcher: false,
        debug: false,
      }),
    ).toEqual({
      showContentUi: false,
      showCompactLauncher: false,
      showDebugLauncher: false,
      debugLauncherPlacement: "hidden",
    });
  });

  it("keeps the debug launcher resident and fixed in normal mode", () => {
    expect(
      resolveContentUiPlan({
        showFloatingSwitcher: true,
        debug: false,
      }),
    ).toEqual({
      showContentUi: true,
      showCompactLauncher: true,
      showDebugLauncher: true,
      debugLauncherPlacement: "fixed-resident",
    });
  });

  it("uses the debug launcher as the only launcher in debug mode", () => {
    expect(
      resolveContentUiPlan({
        showFloatingSwitcher: true,
        debug: true,
      }),
    ).toEqual({
      showContentUi: true,
      showCompactLauncher: false,
      showDebugLauncher: true,
      debugLauncherPlacement: "fixed-resident",
    });
  });
});
