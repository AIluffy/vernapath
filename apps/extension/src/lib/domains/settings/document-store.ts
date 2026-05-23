import { getStoredSettings, setStoredSettings } from "~/lib/platform/storage/settings";

export type SettingsDocument = Record<string, unknown>;

export async function getSettingsDocument(): Promise<SettingsDocument> {
  return (await getStoredSettings<SettingsDocument>()) ?? {};
}

export async function setSettingsDocument(settings: SettingsDocument): Promise<void> {
  await setStoredSettings(settings);
}
