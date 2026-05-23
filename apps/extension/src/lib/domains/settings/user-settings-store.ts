import { reportSuppressedError } from "~/lib/support/shared/errors";
import { dedupe } from "~/utils";
import {
  createDirectSettingSetter,
  getSettings,
  updateSettings,
  type SettingsState,
} from "~/lib/domains/settings/store-core";

export const setDefaultTargetLanguage = createDirectSettingSetter("defaultTargetLanguage");

export const setSourceLanguage = createDirectSettingSetter("sourceLanguage");

export const setThemePreference = createDirectSettingSetter("themePreference");

export const setDefaultMode = createDirectSettingSetter("defaultMode");

export const setNativeFirst = createDirectSettingSetter("nativeFirst");

export const setAutoSwitchToDefaultLanguage = createDirectSettingSetter(
  "autoSwitchToDefaultLanguage",
);

export const setDefaultPageBehavior = createDirectSettingSetter("defaultPageBehavior");

export const setShowFloatingSwitcher = createDirectSettingSetter("showFloatingSwitcher");

export function createRecipeSiteHost(url: string): string | null {
  try {
    return new URL(url).host;
  } catch (error: unknown) {
    reportSuppressedError("settings", "Failed to parse recipe site URL.", error, { url });
    return null;
  }
}

export function isRecipeSiteDisabled(
  url: string,
  settings: Pick<SettingsState, "disabledRecipeHosts">,
): boolean {
  const host = createRecipeSiteHost(url);
  return Boolean(host && settings.disabledRecipeHosts.includes(host));
}

export async function setDisabledRecipeHosts(
  disabledRecipeHosts: string[],
): Promise<SettingsState> {
  return updateSettings({
    disabledRecipeHosts: dedupe(disabledRecipeHosts.filter(Boolean)),
  });
}

export async function disableRecipeForHost(host: string): Promise<SettingsState> {
  const settings = await getSettings();
  if (!host || settings.disabledRecipeHosts.includes(host)) {
    return settings;
  }

  return setDisabledRecipeHosts([...settings.disabledRecipeHosts, host]);
}

export async function enableRecipeForHost(host: string): Promise<SettingsState> {
  const settings = await getSettings();
  if (!host) {
    return settings;
  }

  return setDisabledRecipeHosts(settings.disabledRecipeHosts.filter((value) => value !== host));
}

export const setDebug = createDirectSettingSetter("debug");
