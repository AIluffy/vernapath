<script lang="ts">
  import { onMount } from "svelte";
  import appConfig from "~/app.config";
  import {
    DEFAULT_DASHBOARD_PAGE_ROUTE,
    getDashboardPageHash,
    resolveDashboardPageRouteFromHash,
    type DashboardPageRoute,
  } from "~/lib/platform/browser/dashboard-page";
  import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
  import { getSettings, setThemePreference, type ThemePreference } from "~/lib/domains/settings/store";
  import {
    applyDocumentTheme,
    coerceThemePreference,
    resolveThemeMode,
  } from "./lib/theme";
  import DashboardPage from "./routes/DashboardPage.svelte";
  import SettingsPage from "./routes/SettingsPage.svelte";
  import AppShell from "./components/AppShell.svelte";

  const routeTitleMap: Record<DashboardPageRoute, string> = {
    dashboard: appConfig.pageTitles.dashboard,
    settings: appConfig.pageTitles.settings,
  };

  let route = $state<DashboardPageRoute>(DEFAULT_DASHBOARD_PAGE_ROUTE);
  let themePreference = $state<ThemePreference>("system");
  let prefersDark = $state(false);

  const pageTitle = $derived(`${routeTitleMap[route]} | ${appConfig.shortName}`);

  function syncTheme(nextPreference: ThemePreference, nextPrefersDark = prefersDark) {
    themePreference = nextPreference;
    applyDocumentTheme(resolveThemeMode(nextPreference, nextPrefersDark));
  }

  async function loadThemePreference() {
    const settings = await getSettings();
    syncTheme(settings.themePreference, prefersDark);
  }

  function replaceHash(nextRoute: DashboardPageRoute) {
    const normalizedHash = getDashboardPageHash(nextRoute);
    const nextUrl = `${window.location.pathname}${window.location.search}${normalizedHash}`;
    window.history.replaceState(null, "", nextUrl);
  }

  function syncRoute() {
    const nextRoute = resolveDashboardPageRouteFromHash(window.location.hash);
    route = nextRoute;

    if (window.location.hash !== getDashboardPageHash(nextRoute)) {
      replaceHash(nextRoute);
    }
  }

  function navigate(nextRoute: DashboardPageRoute) {
    if (window.location.hash === getDashboardPageHash(nextRoute)) {
      route = nextRoute;
      return;
    }

    window.location.hash = `/${nextRoute}`;
  }

  async function handleThemePreferenceChange(nextPreference: ThemePreference) {
    syncTheme(nextPreference, prefersDark);
    await setThemePreference(nextPreference);
  }

  onMount(() => {
    syncRoute();
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    prefersDark = mediaQuery.matches;
    void loadThemePreference();

    const handleMediaQueryChange = (event: MediaQueryListEvent) => {
      prefersDark = event.matches;
      applyDocumentTheme(resolveThemeMode(themePreference, event.matches));
    };

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName !== "local" || !(STORAGE_KEYS.settings in changes)) {
        return;
      }

      const nextSettings = changes[STORAGE_KEYS.settings]?.newValue as
        | { themePreference?: string }
        | undefined;

      if (!nextSettings) {
        return;
      }

      syncTheme(coerceThemePreference(nextSettings.themePreference), prefersDark);
    };

    window.addEventListener("hashchange", syncRoute);
    mediaQuery.addEventListener("change", handleMediaQueryChange);
    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      window.removeEventListener("hashchange", syncRoute);
      mediaQuery.removeEventListener("change", handleMediaQueryChange);
      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  });
</script>

<svelte:head>
  <title>{pageTitle}</title>
</svelte:head>

<AppShell
  activeRoute={route}
  onNavigate={navigate}
  {themePreference}
  onThemePreferenceChange={handleThemePreferenceChange}
>
  {#if route === "dashboard"}
    <DashboardPage {navigate} />
  {:else}
    <SettingsPage />
  {/if}
</AppShell>
