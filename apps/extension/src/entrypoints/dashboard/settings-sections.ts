export const SETTINGS_SECTIONS = [
  {
    id: "general",
    label: "General",
    shortLabel: "General",
    eyebrow: "Defaults",
    title: "General Settings",
    description: "Language goals, startup mode, and native-first defaults for everyday browsing.",
    sidebarBadge: undefined,
  },
  {
    id: "providers",
    label: "Providers",
    shortLabel: "Providers",
    eyebrow: "Runtime",
    title: "Provider Settings",
    description: "Inspect native, browser, Ollama, WebLLM, and WASM provider readiness.",
    sidebarBadge: undefined,
  },
  {
    id: "webllm",
    label: "WebLLM",
    shortLabel: "WebLLM",
    eyebrow: "Local model",
    title: "WebLLM Settings",
    description:
      "Choose the browser model, download it locally, and make WebLLM available for fallback translation.",
    sidebarBadge: "Beta",
  },
  {
    id: "language",
    label: "Language & Switching",
    shortLabel: "Language",
    eyebrow: "Resolver",
    title: "Language & Switching",
    description: "Tune source detection, page behavior, and switching assistance for real sites.",
    sidebarBadge: undefined,
  },
  {
    id: "fallback",
    label: "Translation & Fallback",
    shortLabel: "Fallback",
    eyebrow: "Routing",
    title: "Fallback Settings",
    description: "Choose provider priority, quality tradeoffs, and automatic fallback behavior.",
    sidebarBadge: undefined,
  },
  {
    id: "cache",
    label: "Cache & Runtime",
    shortLabel: "Cache",
    eyebrow: "Storage",
    title: "Cache & Runtime",
    description: "Manage cache retention, runtime warmup, and one-click reset actions.",
    sidebarBadge: undefined,
  },
  {
    id: "diagnostics",
    label: "Diagnostics",
    shortLabel: "Diagnostics",
    eyebrow: "Debug",
    title: "Diagnostics",
    description: "Keep troubleshooting controls and runtime summaries in one dedicated place.",
    sidebarBadge: undefined,
  },
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  shortLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  sidebarBadge?: "Beta";
}>;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];
export type SettingsSectionMeta = (typeof SETTINGS_SECTIONS)[number];
