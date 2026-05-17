import { describe, expect, it } from "vite-plus/test";
import {
  clampFloatingLauncherPosition,
  getGroupSelectionState,
  getInitialLanguageStatus,
} from "../launcher-helpers";

describe("launcher helpers", () => {
  it("derives group checkbox state from enabled debug actions", () => {
    expect(getGroupSelectionState(["native.switch", "ollama.translate"], [])).toEqual({
      checked: false,
      indeterminate: false,
    });
    expect(
      getGroupSelectionState(["native.switch", "ollama.translate"], ["native.switch"]),
    ).toEqual({
      checked: false,
      indeterminate: true,
    });
    expect(
      getGroupSelectionState(
        ["native.switch", "ollama.translate"],
        ["native.switch", "ollama.translate"],
      ),
    ).toEqual({
      checked: true,
      indeterminate: false,
    });
  });

  it("clamps launcher coordinates inside the viewport margin", () => {
    expect(
      clampFloatingLauncherPosition(
        { x: -20, y: 500 },
        { width: 120, height: 80 },
        { width: 360, height: 640 },
        16,
      ),
    ).toEqual({ x: 16, y: 500 });

    expect(
      clampFloatingLauncherPosition(
        { x: 340, y: 620 },
        { width: 120, height: 80 },
        { width: 360, height: 640 },
        16,
      ),
    ).toEqual({ x: 224, y: 544 });
  });

  it("marks language status failed when no entries are available", () => {
    expect(getInitialLanguageStatus([])).toBe("failed");
    expect(
      getInitialLanguageStatus([
        {
          code: "en",
          label: "English",
          mode: "native",
          available: true,
          active: false,
        },
      ]),
    ).toBe("idle");
  });
});
