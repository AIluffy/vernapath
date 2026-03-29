<script lang="ts">
  import { onMount } from "svelte";
  import appConfig from "~/app.config";
  import {
    DEFAULT_DASHBOARD_PAGE_ROUTE,
    getDashboardPageHash,
    resolveDashboardPageRouteFromHash,
    type DashboardPageRoute,
  } from "~/lib/browser/dashboard-page";
  import DashboardPage from "./routes/DashboardPage.svelte";
  import OnboardingPage from "./routes/OnboardingPage.svelte";
  import SettingsPage from "./routes/SettingsPage.svelte";

  const routeTitleMap: Record<DashboardPageRoute, string> = {
    dashboard: appConfig.pageTitles.dashboard,
    settings: appConfig.pageTitles.settings,
    onboarding: appConfig.pageTitles.onboarding,
  };

  let route = $state<DashboardPageRoute>(DEFAULT_DASHBOARD_PAGE_ROUTE);

  const pageTitle = $derived(`${routeTitleMap[route]} | ${appConfig.shortName}`);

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
