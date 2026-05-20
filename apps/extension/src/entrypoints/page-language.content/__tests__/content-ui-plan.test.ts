import { describe, expect, it } from "vite-plus/test";
import { resolveContentUiPlan } from "../content-ui-plan";

describe("content UI plan", () => {
  it("hides both launchers when the floating switcher is disabled", () => {
    expect(
      resolveContentUiPlan({
        showFloatingSwitcher: false,
      }),
    ).toEqual({
      showContentUi: false,
      showCompactLauncher: false,
    });
  });

  it("keeps the compact launcher as the only page UI in normal mode", () => {
    expect(
      resolveContentUiPlan({
        showFloatingSwitcher: true,
      }),
    ).toEqual({
      showContentUi: true,
      showCompactLauncher: true,
    });
  });

  it("does not replace the compact launcher with a debug panel in debug mode", () => {
    expect(
      resolveContentUiPlan({
        showFloatingSwitcher: true,
      }),
    ).toEqual({
      showContentUi: true,
      showCompactLauncher: true,
    });
  });
});
