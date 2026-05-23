import type { ThemePreference } from "~/lib/domains/settings/store";

export type ResolvedThemeMode = "light" | "dark";

export function coerceThemePreference(value: string | undefined): ThemePreference {
  if (value === "light" || value === "dark") {
    return value;
  }

  return "system";
}

export function resolveThemeMode(
  themePreference: ThemePreference,
  prefersDark: boolean,
): ResolvedThemeMode {
  if (themePreference === "dark") {
    return "dark";
  }

  if (themePreference === "light") {
    return "light";
  }

  return prefersDark ? "dark" : "light";
}

export function applyDocumentTheme(mode: ResolvedThemeMode): void {
  const root = document.documentElement;

  root.classList.toggle("dark", mode === "dark");
  root.style.colorScheme = mode;
}
