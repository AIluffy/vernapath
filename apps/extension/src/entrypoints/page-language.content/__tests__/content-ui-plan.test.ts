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
      showContentUi: true,
      showProductionLauncher: true,
    });
  });

  it("does not add a separate page UI in debug mode", () => {
    expect(
      resolveContentUiPlan({
        debug: true,
        defaultPageBehavior: "ask-first",
        showFloatingSwitcher: true,
      }),
    ).toEqual({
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
      showContentUi: true,
      showProductionLauncher: true,
    });
  });

  it("keeps only the production launcher in manual-only debug mode", () => {
    expect(
      resolveContentUiPlan({
        debug: true,
        defaultPageBehavior: "manual-only",
        showFloatingSwitcher: true,
      }),
    ).toEqual({
      showContentUi: true,
      showProductionLauncher: true,
    });
  });
});
