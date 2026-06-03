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
  import {
    createDashboardTranslator,
    resolveDashboardLocale,
  } from "./lib/dashboard-i18n";
  import DashboardPage from "./routes/DashboardPage.svelte";
  import SettingsPage from "./routes/SettingsPage.svelte";
  import AppShell from "./components/AppShell.svelte";

  let route = $state<DashboardPageRoute>(DEFAULT_DASHBOARD_PAGE_ROUTE);
  let themePreference = $state<ThemePreference>("system");
  let targetLanguage = $state(appConfig.defaultTargetLanguage);
  let prefersDark = $state(false);

  const dashboardLocale = $derived(resolveDashboardLocale(targetLanguage));
  const i18n = $derived(createDashboardTranslator(dashboardLocale));
  const pageTitle = $derived(
    `${route === "dashboard" ? i18n.t("app.page.dashboardTitle") : i18n.t("app.page.settingsTitle")} | ${appConfig.shortName}`,
  );
  const themeMode = $derived(resolveThemeMode(themePreference, prefersDark));

  function syncTheme(nextPreference: ThemePreference, nextPrefersDark = prefersDark) {
    themePreference = nextPreference;
    prefersDark = nextPrefersDark;
  }

  $effect(() => {
    applyDocumentTheme(themeMode);
  });

  async function loadStoredSettings() {
    const settings = await getSettings();
    syncTheme(settings.themePreference, prefersDark);
    targetLanguage = settings.defaultTargetLanguage;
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
    syncTheme(themePreference, mediaQuery.matches);
    void loadStoredSettings();

    const handleMediaQueryChange = (event: MediaQueryListEvent) => {
      syncTheme(themePreference, event.matches);
    };

    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName !== "local" || !(STORAGE_KEYS.settings in changes)) {
        return;
      }

      const nextSettings = changes[STORAGE_KEYS.settings]?.newValue as
        | { defaultTargetLanguage?: string; themePreference?: string }
        | undefined;

      if (!nextSettings) {
        return;
      }

      syncTheme(coerceThemePreference(nextSettings.themePreference), prefersDark);
      targetLanguage = nextSettings.defaultTargetLanguage ?? targetLanguage;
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
  {i18n}
  onNavigate={navigate}
  {themePreference}
  onThemePreferenceChange={handleThemePreferenceChange}
>
  {#if route === "dashboard"}
    <DashboardPage {navigate} {i18n} />
  {:else}
    <SettingsPage {i18n} />
  {/if}
</AppShell>
