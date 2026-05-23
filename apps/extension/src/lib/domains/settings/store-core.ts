import { getSettingsDocument, updateSettingsDocument } from "~/lib/domains/settings/document-store";
import {
  DEFAULT_SYSTEM_TUNING,
  DEFAULT_USER_SETTINGS,
  getSystemTuningSlice,
  getUserSettingsSlice,
  normalizeSystemTuning,
  normalizeUserSettings,
  type SettingsState,
  type SystemTuning,
  type UserSettings,
} from "~/lib/domains/settings/index";

export type { SettingsState, SystemTuning, UserSettings } from "~/lib/domains/settings/index";

export const DEFAULT_SETTINGS: SettingsState = {
  ...DEFAULT_USER_SETTINGS,
  ...DEFAULT_SYSTEM_TUNING,
};

export function normalizeSettings(
  storedSettings: Partial<SettingsState> | undefined,
): SettingsState {
  return {
    ...normalizeUserSettings(storedSettings),
    ...normalizeSystemTuning(storedSettings),
  };
}

export async function getSettings(): Promise<SettingsState> {
  return normalizeSettings(await getSettingsDocument());
}

export async function getUserSettings(): Promise<UserSettings> {
  return getUserSettingsSlice(await getSettings());
}

export async function getSystemTuning(): Promise<SystemTuning> {
  return getSystemTuningSlice(await getSettings());
}

export async function updateSettings(patch: Partial<SettingsState>): Promise<SettingsState> {
  return updateSettingsDocument((currentDocument) => {
    const nextSettings = normalizeSettings({
      ...currentDocument,
      ...patch,
    });

    return {
      settings: {
        ...currentDocument,
        ...nextSettings,
      },
      result: nextSettings,
    };
  });
}

export async function resetSettings(): Promise<SettingsState> {
  return updateSettingsDocument((currentDocument) => {
    const nextSettings = normalizeSettings(DEFAULT_SETTINGS);

    return {
      settings: {
        ...currentDocument,
        ...nextSettings,
      },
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
