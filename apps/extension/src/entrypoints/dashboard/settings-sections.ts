export const SETTINGS_SECTIONS = [
  {
    id: "general",
    label: "General",
    shortLabel: "General",
    eyebrow: "Basics",
    title: "General",
    description: "Language defaults, page behavior, and privacy controls for everyday reading.",
    sidebarBadge: undefined,
  },
  {
    id: "translation-strategy",
    label: "Translation Strategy",
    shortLabel: "Strategy",
    eyebrow: "Routing",
    title: "Translation Strategy",
    description:
      "Decide how VernaPath reads a page, prefers site language support, and falls back to translation.",
    sidebarBadge: undefined,
  },
  {
    id: "engines",
    label: "Engines",
    shortLabel: "Engines",
    eyebrow: "Providers",
    title: "Engines",
    description:
      "Manage local and cloud providers used when site language switching is not enough.",
    sidebarBadge: undefined,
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

export const DEFAULT_SETTINGS_SECTION_ID = SETTINGS_SECTIONS[0].id satisfies SettingsSectionId;

interface SettingsSectionMetaShape {
  id: string;
  label: string;
  shortLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  sidebarBadge?: "Beta";
}

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];
export type SettingsSectionMeta = (typeof SETTINGS_SECTIONS)[number];
