<script lang="ts">
  import { onMount } from "svelte";
  import appConfig from "~/app.config";
  import {
    DEFAULT_DASHBOARD_PAGE_ROUTE,
    getDashboardPageHash,
    resolveDashboardPageRouteFromHash,
    type DashboardPageRoute,
  } from "~/lib/platform/browser/dashboard-page";
  import { STORAGE_ITEMS } from "~/lib/platform/storage/items";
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
  import {
    DEFAULT_TOAST_DURATION_MS,
    MAX_VISIBLE_TOASTS,
    type ToastMessage,
    type ToastMessageInput,
  } from "./lib/toast";
  import DashboardPage from "./routes/DashboardPage.svelte";
  import SettingsPage from "./routes/SettingsPage.svelte";
  import AppShell from "./components/AppShell.svelte";
  import ToastViewport from "./components/ToastViewport.svelte";

  let route = $state<DashboardPageRoute>(DEFAULT_DASHBOARD_PAGE_ROUTE);
  let themePreference = $state<ThemePreference>("system");
  let targetLanguage = $state(appConfig.defaultTargetLanguage);
  let prefersDark = $state(false);
  let toastMessages = $state<ToastMessage[]>([]);
  const toastTimeouts: Record<string, number | undefined> = {};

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

  function createToastId(): string {
    if ("crypto" in globalThis && typeof globalThis.crypto.randomUUID === "function") {
      return globalThis.crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function clearToastTimer(id: string) {
    const timeout = toastTimeouts[id];
    if (timeout === undefined) {
      return;
    }

    window.clearTimeout(timeout);
    delete toastTimeouts[id];
  }

  function dismissToast(id: string) {
    clearToastTimer(id);
    toastMessages = toastMessages.filter((message) => message.id !== id);
  }

  function showToast(message: ToastMessageInput) {
    const id = createToastId();
    const nextMessage: ToastMessage = { ...message, id };
    const nextMessages = [...toastMessages, nextMessage].slice(-MAX_VISIBLE_TOASTS);
    const visibleIds = new Set(nextMessages.map((entry) => entry.id));

    for (const existingId of Object.keys(toastTimeouts)) {
      if (!visibleIds.has(existingId)) {
        clearToastTimer(existingId);
      }
    }

    toastMessages = nextMessages;
    toastTimeouts[id] = window.setTimeout(
      () => dismissToast(id),
      message.durationMs ?? DEFAULT_TOAST_DURATION_MS,
    );
  }

  function clearToastTimers() {
    for (const id of Object.keys(toastTimeouts)) {
      clearToastTimer(id);
    }
  }

  onMount(() => {
    syncRoute();
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    syncTheme(themePreference, mediaQuery.matches);
    void loadStoredSettings();

    const handleMediaQueryChange = (event: MediaQueryListEvent) => {
      syncTheme(themePreference, event.matches);
    };

    const unwatchSettings = STORAGE_ITEMS.settings.watch((newValue) => {
      const nextSettings = newValue as
        | { defaultTargetLanguage?: string; themePreference?: string }
        | null;

      if (!nextSettings) {
        return;
      }

      syncTheme(coerceThemePreference(nextSettings.themePreference), prefersDark);
      targetLanguage = nextSettings.defaultTargetLanguage ?? targetLanguage;
    });

    window.addEventListener("hashchange", syncRoute);
    mediaQuery.addEventListener("change", handleMediaQueryChange);

    return () => {
      window.removeEventListener("hashchange", syncRoute);
      mediaQuery.removeEventListener("change", handleMediaQueryChange);
      unwatchSettings();
      clearToastTimers();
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
    <DashboardPage {navigate} {i18n} onToast={showToast} />
  {:else}
    <SettingsPage {i18n} onToast={showToast} />
  {/if}
</AppShell>

<ToastViewport
  messages={toastMessages}
  label={i18n.t("alert.notifications")}
  dismissLabel={i18n.t("alert.dismiss")}
  onDismiss={dismissToast}
/>
