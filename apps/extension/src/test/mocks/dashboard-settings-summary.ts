import { vi } from "vite-plus/test";

vi.mock("~/entrypoints/dashboard/lib/app-settings-summary", () => ({
  COMMON_LANGUAGE_OPTIONS: [
    { code: "en", label: "English" },
    { code: "zh-CN", label: "Chinese (Simplified)" },
  ],
  START_BEHAVIOR_OPTIONS: [
    { value: "lite", label: "Minimal" },
    { value: "auto", label: "Adaptive" },
    { value: "enhanced", label: "Eager" },
  ],
  THEME_OPTIONS: [
    { value: "system", label: "System" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
  ],
}));
