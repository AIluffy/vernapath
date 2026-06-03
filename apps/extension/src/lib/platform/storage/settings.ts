import { STORAGE_ITEMS } from "./items";

export async function getStoredSettings<TSettings>(): Promise<Partial<TSettings> | undefined> {
  return ((await STORAGE_ITEMS.settings.getValue()) as Partial<TSettings> | null) ?? undefined;
}

export async function setStoredSettings<TSettings>(settings: TSettings): Promise<void> {
  await STORAGE_ITEMS.settings.setValue(settings as Record<string, unknown>);
}
