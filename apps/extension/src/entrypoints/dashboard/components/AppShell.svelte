<script lang="ts">
  import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
  import MonitorCog from "@lucide/svelte/icons/monitor-cog";
  import MoonStar from "@lucide/svelte/icons/moon-star";
  import Settings2 from "@lucide/svelte/icons/settings-2";
  import SunMedium from "@lucide/svelte/icons/sun-medium";
  import type { Snippet } from "svelte";
  import appConfig from "~/app.config";
  import { ScrollArea } from "~/components/ui/scroll-area/index.js";
  import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
  import type { ThemePreference } from "~/lib/domains/settings/store";
  import StatusBadge from "./StatusBadge.svelte";

  interface Props {
    activeRoute: Extract<DashboardPageRoute, "dashboard" | "settings">;
    title: string;
    copy: string;
    routeLabel: string;
    routeTone?: "neutral" | "accent" | "success";
    themePreference: ThemePreference;
    onNavigate: (route: DashboardPageRoute) => void;
    onThemePreferenceChange: (themePreference: ThemePreference) => void | Promise<void>;
    children?: Snippet;
  }

  const navItems = [
    { route: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { route: "settings", label: "Settings", icon: Settings2 },
  ] as const;

  const themeItems = [
    { value: "system", label: "System", icon: MonitorCog },
    { value: "light", label: "Light", icon: SunMedium },
    { value: "dark", label: "Dark", icon: MoonStar },
  ] as const;

  let {
    activeRoute,
    title,
    copy,
    routeLabel,
    routeTone = "neutral",
    themePreference,
    onNavigate,
    onThemePreferenceChange,
    children,
  }: Props = $props();
</script>

<div class="workspace-shell">
  <div class="workspace-titlebar">
    <div class="workspace-titlebar-section">
      <div class="workspace-brand-mark" aria-label={appConfig.name}>
        <img class="workspace-brand-icon" src="/icon/32.png" alt="" />
      </div>
      <div class="min-w-0 flex items-center gap-3 overflow-hidden">
        <span class="workspace-title">{appConfig.shortName}</span>
        <span class="text-xs text-muted-foreground/70">/</span>
        <span class="workspace-title truncate">{title}</span>
        <StatusBadge label={routeLabel} tone={routeTone} />
        <span class="workspace-copy">{copy}</span>
      </div>
    </div>

    <div class="workspace-actions">
      <div class="workspace-nav" aria-label="Primary navigation">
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

      <div class="workspace-nav" aria-label="Theme preference">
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

  <ScrollArea class="workspace-main">
    <div class="workspace-content">
      {@render children?.()}
    </div>
  </ScrollArea>
</div>
