import { describe, expect, it } from "vite-plus/test";
import { resolveContentUiPlan } from "../content-ui-plan";

describe("content UI plan", () => {
  it("hides both launchers when the floating switcher is disabled", () => {
    expect(
      resolveContentUiPlan({
        debug: false,
        defaultPageBehavior: "ask-first",
        showFloatingSwitcher: false,
      }),
    ).toEqual({
      showDebugLauncher: false,
      showContentUi: false,
      showProductionLauncher: false,
    });
  });

  it("uses the production launcher as the only page UI in normal mode", () => {
    expect(
      resolveContentUiPlan({
        debug: false,
        defaultPageBehavior: "ask-first",
        showFloatingSwitcher: true,
      }),
    ).toEqual({
      showDebugLauncher: false,
      showContentUi: true,
      showProductionLauncher: true,
    });
  });

  it("keeps the debug launcher separate from the production launcher in debug mode", () => {
    expect(
      resolveContentUiPlan({
        debug: true,
        defaultPageBehavior: "ask-first",
        showFloatingSwitcher: true,
      }),
    ).toEqual({
      showDebugLauncher: true,
      showContentUi: true,
      showProductionLauncher: true,
    });
  });

  it("keeps the production launcher visible in manual-only mode", () => {
    expect(
      resolveContentUiPlan({
        debug: false,
        defaultPageBehavior: "manual-only",
        showFloatingSwitcher: true,
      }),
    ).toEqual({
      showDebugLauncher: false,
      showContentUi: true,
      showProductionLauncher: true,
    });
  });

  it("keeps production and troubleshooting UI available in manual-only debug mode", () => {
    expect(
      resolveContentUiPlan({
        debug: true,
        defaultPageBehavior: "manual-only",
        showFloatingSwitcher: true,
      }),
    ).toEqual({
      showDebugLauncher: true,
      showContentUi: true,
      showProductionLauncher: true,
    });
  });
});
