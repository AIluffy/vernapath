import { STORAGE_KEYS } from "./keys";
import { storageLocalGet, storageLocalSet } from "./local";

export async function getStoredSettings<TSettings>(): Promise<Partial<TSettings> | undefined> {
  const stored = await storageLocalGet<Partial<TSettings>>(STORAGE_KEYS.settings);
  return stored[STORAGE_KEYS.settings];
}

export async function setStoredSettings<TSettings>(settings: TSettings): Promise<void> {
  await storageLocalSet({
    [STORAGE_KEYS.settings]: settings,
  });
}
