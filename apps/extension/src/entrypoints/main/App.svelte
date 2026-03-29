<script lang="ts">
  import { onMount } from "svelte";
  import appConfig from "~/app.config";
  import StartupDashboard from "~/components/dashboard/StartupDashboard.svelte";
  import {
    EXTENSION_HUB_ROUTES,
    type ExtensionHubRoute,
  } from "~/lib/browser/extension-hub";

  type DashboardSurface = "popup" | "options" | "sidepanel";

  interface HubView {
    route: ExtensionHubRoute;
    label: string;
    title: string;
    summary: string;
    surface: DashboardSurface;
  }

  const hubViews: Record<Exclude<ExtensionHubRoute, "welcome">, HubView> = {
    normal: {
      route: "normal",
      label: "Normal",
      title: appConfig.pageTitles.popup,
      summary:
        "Current-page switching first, with native resolution and fallback controls close at hand.",
      surface: "popup",
    },
    settings: {
      route: "settings",
      label: "Settings",
      title: appConfig.pageTitles.options,
      summary:
        "Provider configuration, startup mode, recovery controls, and reset tools live here.",
      surface: "options",
    },
    diagnostics: {
      route: "diagnostics",
      label: "Diagnostics",
      title: appConfig.pageTitles.sidepanel,
      summary:
        "Inspect tab state, cache behavior, provider signals, and the current page capability snapshot.",
      surface: "sidepanel",
    },
  };
  const primaryRoutes = ["normal", "settings", "diagnostics"] as const;

  const routeSet = new Set<string>(EXTENSION_HUB_ROUTES);

  let route = $state<ExtensionHubRoute>("normal");

  function normalizeRoute(hash: string): ExtensionHubRoute {
    const candidate = hash.replace(/^#\/?/, "").trim();
    if (routeSet.has(candidate)) {
      return candidate as ExtensionHubRoute;
    }
    return "normal";
  }

  function setRoute(nextRoute: Exclude<ExtensionHubRoute, "welcome">) {
    window.location.hash = `/${nextRoute}`;
  }

  function syncRoute() {
    route = normalizeRoute(window.location.hash);
    document.title =
      route === "welcome"
        ? `${appConfig.shortName} Setup`
        : `${hubViews[route].title} | ${appConfig.shortName}`;
  }

  onMount(() => {
    syncRoute();
    window.addEventListener("hashchange", syncRoute);

    return () => {
      window.removeEventListener("hashchange", syncRoute);
    };
  });
</script>

<main class="app-shell">
  <div class="mx-auto flex w-full max-w-6xl flex-col gap-4">
    <section class="card-surface overflow-hidden p-0">
      <div class="border-b border-stone-200/80 bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.2),transparent_35%),linear-gradient(135deg,rgba(255,255,255,0.96),rgba(248,244,236,0.94))] px-5 py-6">
        <div class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div class="max-w-2xl">
            <p class="eyebrow">Dedicated hub</p>
            <h1 class="panel-title mt-3">One extension page, all the original controls.</h1>
            <p class="panel-copy mt-3">
              The toolbar icon and first-install flow now land on this page instead of splitting
              across popup, options, and side panel entrypoints.
            </p>
          </div>

          <nav class="grid gap-2 sm:grid-cols-3">
            {#each primaryRoutes as primaryRoute (primaryRoute)}
              <button
                class={route === primaryRoute ? "primary-button" : "secondary-button"}
                type="button"
                onclick={() => setRoute(primaryRoute)}
              >
                {hubViews[primaryRoute].label}
              </button>
            {/each}
          </nav>
        </div>
      </div>

      <div class="grid gap-3 border-t border-white/60 bg-stone-50/60 px-5 py-4 lg:grid-cols-[1.2fr_2fr]">
        <article class="rounded-2xl border border-stone-200/80 bg-white/80 p-4">
          <p class="text-xs font-semibold uppercase tracking-[0.22em] text-sand-700">Routing</p>
          <p class="mt-3 text-sm font-semibold text-stone-900">
            {route === "welcome" ? "Welcome" : hubViews[route].label}
          </p>
          <p class="mt-2 text-sm leading-6 text-stone-600">
            {#if route === "welcome"}
              Start in Normal for the old popup workflow, then move into Settings or Diagnostics
              without leaving the dedicated extension page.
            {:else}
              {hubViews[route].summary}
            {/if}
          </p>
        </article>

        <section class="grid gap-3 md:grid-cols-3">
          <article class="rounded-2xl border border-stone-200/80 bg-white/75 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">
              <code>#/normal</code>
            </p>
            <p class="mt-2 text-sm font-semibold text-stone-900">Toolbar workflow</p>
            <p class="mt-2 text-sm leading-6 text-stone-600">
              Mirrors the original popup actions in a full-page tab.
            </p>
          </article>

          <article class="rounded-2xl border border-stone-200/80 bg-white/75 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">
              <code>#/settings</code>
            </p>
            <p class="mt-2 text-sm font-semibold text-stone-900">Configuration</p>
            <p class="mt-2 text-sm leading-6 text-stone-600">
              Reuses the previous options surface for provider and runtime settings.
            </p>
          </article>

          <article class="rounded-2xl border border-stone-200/80 bg-white/75 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">
              <code>#/diagnostics</code>
            </p>
            <p class="mt-2 text-sm font-semibold text-stone-900">Inspection</p>
            <p class="mt-2 text-sm leading-6 text-stone-600">
              Keeps the deeper summary and diagnostics view that previously lived in the side panel.
            </p>
          </article>
        </section>
      </div>
    </section>

    {#if route === "welcome"}
      <section class="card-surface border-sand-200/90 bg-[linear-gradient(135deg,rgba(251,191,36,0.08),rgba(255,255,255,0.92))]">
        <p class="eyebrow">Installed</p>
        <h2 class="panel-title mt-3">The extension now opens in its own workspace tab.</h2>
        <p class="panel-copy mt-3 max-w-3xl">
          This keeps the original runtime controls intact while giving them enough room to breathe.
          Jump straight into the normal workflow, or move into settings and diagnostics when you
          need deeper control.
        </p>

        <div class="mt-5 grid gap-3 sm:grid-cols-3">
          <button class="primary-button" type="button" onclick={() => setRoute("normal")}>
            Enter normal view
          </button>
          <button class="secondary-button" type="button" onclick={() => setRoute("settings")}>
            Review settings
          </button>
          <button class="secondary-button" type="button" onclick={() => setRoute("diagnostics")}>
            Open diagnostics
          </button>
        </div>
      </section>
    {/if}

    <StartupDashboard
      surface={route === "welcome" ? "popup" : hubViews[route].surface}
      title={route === "welcome" ? appConfig.pageTitles.popup : hubViews[route].title}
    />
  </div>
</main>
