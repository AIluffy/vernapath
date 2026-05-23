import type { AiSettings } from "~/lib/domains/ai/types";
import { getAiSettings } from "~/lib/domains/ai/settings-store";
import { getSettings, type SettingsState } from "~/lib/domains/settings/store";
import {
  getTranslationSettings,
  type TranslationSettings,
} from "~/lib/domains/translation/settings-store";

export interface AppSettingsSnapshot extends SettingsState, TranslationSettings {
  ai: AiSettings;
}

export async function getAppSettingsSnapshot(): Promise<AppSettingsSnapshot> {
  const [settings, translationSettings, ai] = await Promise.all([
    getSettings(),
    getTranslationSettings(),
    getAiSettings(),
  ]);

  return {
    ...settings,
    ...translationSettings,
    ai,
  };
}
