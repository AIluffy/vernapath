import {
  DEFAULT_DASHBOARD_TRANSLATOR,
  type DashboardMessageKey,
  type DashboardTranslator,
} from "./lib/dashboard-i18n";

const SETTINGS_SECTION_IDS = [
  "general",
  "translation-strategy",
  "engines",
  "cache-runtime",
  "diagnostics",
] as const;

const SETTINGS_SECTION_KEYS = {
  general: "general",
  "translation-strategy": "strategy",
  engines: "engines",
  "cache-runtime": "cache",
  diagnostics: "diagnostics",
} as const satisfies Record<(typeof SETTINGS_SECTION_IDS)[number], string>;

export function getSettingsSections(i18n: DashboardTranslator = DEFAULT_DASHBOARD_TRANSLATOR) {
  return SETTINGS_SECTION_IDS.map((id) => {
    const key = SETTINGS_SECTION_KEYS[id];

    return {
      id,
      label: i18n.t(`settings.section.${key}.label` as DashboardMessageKey),
      shortLabel: i18n.t(`settings.section.${key}.shortLabel` as DashboardMessageKey),
      eyebrow: i18n.t(`settings.section.${key}.eyebrow` as DashboardMessageKey),
      title: i18n.t(`settings.section.${key}.title` as DashboardMessageKey),
      description: i18n.t(`settings.section.${key}.description` as DashboardMessageKey),
      sidebarBadge: undefined,
    };
  }) satisfies ReadonlyArray<SettingsSectionMetaShape>;
}

export const SETTINGS_SECTIONS = getSettingsSections();

export const DEFAULT_SETTINGS_SECTION_ID = "general" satisfies SettingsSectionId;

interface SettingsSectionMetaShape {
  id: SettingsSectionId;
  label: string;
  shortLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  sidebarBadge?: "Beta";
}

export type SettingsSectionId = (typeof SETTINGS_SECTION_IDS)[number];
export type SettingsSectionMeta = ReturnType<typeof getSettingsSections>[number];
