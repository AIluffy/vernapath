export const SETTINGS_MODES = [
  {
    id: "basic",
    label: "Basic",
    title: "Basic Settings",
    description: "Everyday language preferences for reading pages in the language you want.",
  },
  {
    id: "advanced",
    label: "Advanced",
    title: "Advanced Console",
    description: "Engine, cache, and troubleshooting controls for deeper setup work.",
  },
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  title: string;
  description: string;
}>;

export const DEFAULT_SETTINGS_MODE = "basic" satisfies SettingsModeId;

export const BASIC_SETTINGS_SECTION = {
  id: "basic",
  label: "Basic",
  shortLabel: "Basic",
  eyebrow: "Everyday",
  title: "Basic Settings",
  description:
    "Choose the page language experience, on-page behavior, and local-first privacy posture.",
  sidebarBadge: undefined,
} as const satisfies SettingsSectionMetaShape;

export const ADVANCED_SETTINGS_SECTIONS = [
  {
    id: "translation-engines",
    label: "Translation Engines",
    shortLabel: "Engines",
    eyebrow: "Routing",
    title: "Translation Engines",
    description:
      "Select and configure the engine route used when a page cannot switch languages itself.",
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
    id: "cache-runtime",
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
] as const satisfies ReadonlyArray<SettingsSectionMetaShape>;

export const SETTINGS_SECTIONS = ADVANCED_SETTINGS_SECTIONS;
export const DEFAULT_ADVANCED_SETTINGS_SECTION_ID = ADVANCED_SETTINGS_SECTIONS[0]
  .id satisfies SettingsSectionId;

interface SettingsSectionMetaShape {
  id: string;
  label: string;
  shortLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  sidebarBadge?: "Beta";
}

export type SettingsModeId = (typeof SETTINGS_MODES)[number]["id"];
export type SettingsSectionId = (typeof ADVANCED_SETTINGS_SECTIONS)[number]["id"];
export type SettingsSectionMeta = (typeof ADVANCED_SETTINGS_SECTIONS)[number];
