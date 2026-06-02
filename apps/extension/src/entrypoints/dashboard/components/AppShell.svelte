<script lang="ts">
  import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
  import MonitorCog from "@lucide/svelte/icons/monitor-cog";
  import MoonStar from "@lucide/svelte/icons/moon-star";
  import Settings2 from "@lucide/svelte/icons/settings-2";
  import SunMedium from "@lucide/svelte/icons/sun-medium";
  import type { Snippet } from "svelte";
  import appConfig from "~/app.config";
  import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
  import type { ThemePreference } from "~/lib/domains/settings/store";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../lib/dashboard-i18n";

  interface Props {
    activeRoute: Extract<DashboardPageRoute, "dashboard" | "settings">;
    i18n?: DashboardTranslator;
    themePreference: ThemePreference;
    onNavigate: (route: DashboardPageRoute) => void;
    onThemePreferenceChange: (themePreference: ThemePreference) => void | Promise<void>;
    children?: Snippet;
  }

  let {
    activeRoute,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    themePreference,
    onNavigate,
    onThemePreferenceChange,
    children,
  }: Props = $props();

  const navItems = $derived([
    { route: "dashboard", label: i18n.t("app.nav.dashboard"), icon: LayoutDashboard },
    { route: "settings", label: i18n.t("app.nav.settings"), icon: Settings2 },
  ] as const);

  const themeItems = $derived([
    { value: "system", label: i18n.t("app.theme.system"), icon: MonitorCog },
    { value: "light", label: i18n.t("app.theme.light"), icon: SunMedium },
    { value: "dark", label: i18n.t("app.theme.dark"), icon: MoonStar },
  ] as const);
</script>

<div class="workspace-shell" data-route={activeRoute}>
  <div class="workspace-titlebar">
    <div class="workspace-titlebar-section">
      <div class="workspace-brand-mark" aria-label={appConfig.name}>
        <img class="workspace-brand-icon" src="/icon/32.png" alt="" />
      </div>
      <div class="min-w-0 flex items-center gap-3 overflow-hidden">
        <span class="workspace-title">{appConfig.shortName}</span>
      </div>
    </div>

    <div class="workspace-actions">
      <div class="workspace-nav" aria-label={i18n.t("app.nav.primary")}>
        {#each navItems as item (item.route)}
          <button
            class="workspace-nav-button"
            data-active={activeRoute === item.route}
            type="button"
            onclick={() => onNavigate(item.route)}
          >
            <item.icon class="size-3.5" />
            <span>{item.label}</span>
          </button>
        {/each}
      </div>

      <div class="workspace-nav" aria-label={i18n.t("app.theme.preference")}>
        {#each themeItems as item (item.value)}
          <button
            class="workspace-nav-button px-2.5"
            data-active={themePreference === item.value}
            title={item.label}
            type="button"
            onclick={() => onThemePreferenceChange(item.value)}
          >
            <item.icon class="size-3.5" />
            <span class="sr-only">{item.label}</span>
          </button>
        {/each}
      </div>
    </div>
  </div>

  <main class="workspace-main">
    <div class="workspace-content">
      {@render children?.()}
    </div>
  </main>
</div>
