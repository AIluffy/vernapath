import { reportSuppressedError } from "~/lib/support/shared/errors";
import { createDirectSettingSetter, type SettingsState } from "~/lib/domains/settings/store-core";

export const setDefaultTargetLanguage = createDirectSettingSetter("defaultTargetLanguage");

export const setSourceLanguage = createDirectSettingSetter("sourceLanguage");

export const setThemePreference = createDirectSettingSetter("themePreference");

export const setNativeFirst = createDirectSettingSetter("nativeFirst");

export const setAutoSwitchToDefaultLanguage = createDirectSettingSetter(
  "autoSwitchToDefaultLanguage",
);

export const setDefaultPageBehavior = createDirectSettingSetter("defaultPageBehavior");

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

export const setDebug = createDirectSettingSetter("debug");
