<script lang="ts">
  import { onMount } from "svelte";
  import appConfig from "~/app.config";
  import {
    DEFAULT_EXTENSION_APP_ROUTE,
    getExtensionAppHash,
    resolveExtensionAppRouteFromHash,
    type ExtensionAppRoute,
  } from "~/lib/browser/extension-app";
  import DashboardPage from "./routes/DashboardPage.svelte";
  import OnboardingPage from "./routes/OnboardingPage.svelte";
  import SettingsPage from "./routes/SettingsPage.svelte";

  const routeTitleMap: Record<ExtensionAppRoute, string> = {
    dashboard: appConfig.pageTitles.dashboard,
    settings: appConfig.pageTitles.settings,
    onboarding: appConfig.pageTitles.onboarding,
  };

  let route = $state<ExtensionAppRoute>(DEFAULT_EXTENSION_APP_ROUTE);

  const pageTitle = $derived(`${routeTitleMap[route]} | ${appConfig.shortName}`);

  function replaceHash(nextRoute: ExtensionAppRoute) {
    const normalizedHash = getExtensionAppHash(nextRoute);
    const nextUrl = `${window.location.pathname}${window.location.search}${normalizedHash}`;
    window.history.replaceState(null, "", nextUrl);
  }

  function syncRoute() {
    const nextRoute = resolveExtensionAppRouteFromHash(window.location.hash);
    route = nextRoute;

    if (window.location.hash !== getExtensionAppHash(nextRoute)) {
      replaceHash(nextRoute);
    }
  }

  function navigate(nextRoute: ExtensionAppRoute) {
    if (window.location.hash === getExtensionAppHash(nextRoute)) {
      route = nextRoute;
      return;
    }

    window.location.hash = `/${nextRoute}`;
  }

  onMount(() => {
    syncRoute();
    window.addEventListener("hashchange", syncRoute);

    return () => {
      window.removeEventListener("hashchange", syncRoute);
    };
  });
</script>

<svelte:head>
  <title>{pageTitle}</title>
</svelte:head>

{#if route === "dashboard"}
  <DashboardPage {navigate} />
{:else if route === "settings"}
  <SettingsPage {navigate} />
{:else}
  <OnboardingPage {navigate} />
{/if}
