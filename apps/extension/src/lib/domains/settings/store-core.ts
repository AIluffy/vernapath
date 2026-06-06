import { getSettingsDocument, updateSettingsDocument } from "~/lib/domains/settings/document-store";
import { sanitizeTranslationSettingsDocument } from "~/lib/domains/translation/settings-store";
import {
  DEFAULT_SYSTEM_TUNING,
  DEFAULT_USER_SETTINGS,
  normalizeSystemTuning,
  normalizeUserSettings,
  type SettingsState,
} from "~/lib/domains/settings/index";

export type { SettingsState } from "~/lib/domains/settings/index";

export const DEFAULT_SETTINGS: SettingsState = {
  ...DEFAULT_USER_SETTINGS,
  ...DEFAULT_SYSTEM_TUNING,
};

function normalizeSettings(storedSettings: Partial<SettingsState> | undefined): SettingsState {
  return {
    ...normalizeUserSettings(storedSettings),
    ...normalizeSystemTuning(storedSettings),
  };
}

export async function getSettings(): Promise<SettingsState> {
  return normalizeSettings(await getSettingsDocument());
}

export async function updateSettings(patch: Partial<SettingsState>): Promise<SettingsState> {
  return updateSettingsDocument((currentDocument) => {
    const nextSettings = normalizeSettings({
      ...currentDocument,
      ...patch,
    });

    return {
      settings: sanitizeTranslationSettingsDocument({
        ...currentDocument,
        ...nextSettings,
      }),
      result: nextSettings,
    };
  });
}

type DirectSettingKey = keyof SettingsState;

function setDirectSetting<TKey extends DirectSettingKey>(
  key: TKey,
  value: SettingsState[TKey],
): Promise<SettingsState> {
  return updateSettings({
    [key]: value,
  } as Partial<SettingsState>);
}

export function createDirectSettingSetter<TKey extends DirectSettingKey>(
  key: TKey,
): (value: SettingsState[TKey]) => Promise<SettingsState> {
  return (value) => setDirectSetting(key, value);
}
