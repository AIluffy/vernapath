<script lang="ts">
  import type { Snippet } from "svelte";
  import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
  import Rocket from "@lucide/svelte/icons/rocket";
  import Settings2 from "@lucide/svelte/icons/settings-2";
  import appConfig from "~/app.config";
  import { ScrollArea } from "~/components/ui/scroll-area/index.js";
  import * as Sidebar from "~/components/ui/sidebar/index.js";
  import type { DashboardPageRoute } from "~/lib/browser/dashboard-page";
  import StatusBadge from "./StatusBadge.svelte";

  interface Props {
    activeRoute: DashboardPageRoute;
    eyebrow: string;
    title: string;
    copy: string;
    routeLabel: string;
    routeTone?: "neutral" | "accent" | "success";
    onNavigate: (route: DashboardPageRoute) => void;
    children?: Snippet;
  }

  let {
    activeRoute,
    eyebrow,
    title,
    copy,
    routeLabel,
    routeTone = "neutral",
    onNavigate,
    children,
  }: Props = $props();

  const navItems: Array<{
    route: DashboardPageRoute;
    label: string;
    summary: string;
    icon: typeof LayoutDashboard;
  }> = [
    {
      route: "dashboard",
      label: "Dashboard",
      summary: "Operational home",
      icon: LayoutDashboard,
    },
    {
      route: "settings",
      label: "Settings",
      summary: "Persistent preferences",
      icon: Settings2,
    },
    {
      route: "onboarding",
      label: "Onboarding",
      summary: "First-run guidance",
      icon: Rocket,
    },
  ];
</script>

<Sidebar.Provider>
  <Sidebar.Sidebar variant="inset" collapsible="icon">
    <Sidebar.Header class="border-b border-sidebar-border/70">
      <div class="flex items-center gap-3 px-2 py-2">
        <div class="flex size-10 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
          <Rocket class="size-4" />
        </div>
        <div class="grid flex-1 text-left group-data-[collapsible=icon]:hidden">
          <span class="text-sm font-semibold">{appConfig.shortName}</span>
          <span class="text-xs text-sidebar-foreground/70">Language switching workspace</span>
        </div>
      </div>
    </Sidebar.Header>

    <Sidebar.Content>
      <Sidebar.Group>
        <Sidebar.GroupLabel>Routes</Sidebar.GroupLabel>
        <Sidebar.GroupContent>
          <Sidebar.Menu>
            {#each navItems as item (item.route)}
              <Sidebar.MenuItem>
                <Sidebar.MenuButton
                  isActive={activeRoute === item.route}
                  onclick={() => onNavigate(item.route)}
                >
                  <item.icon />
                  <span>{item.label}</span>
                </Sidebar.MenuButton>
              </Sidebar.MenuItem>
            {/each}
          </Sidebar.Menu>
        </Sidebar.GroupContent>
      </Sidebar.Group>
    </Sidebar.Content>

    <Sidebar.Footer class="border-t border-sidebar-border/70">
      <div class="px-2 py-2 group-data-[collapsible=icon]:hidden">
        <p class="text-xs uppercase tracking-[0.2em] text-sidebar-foreground/70">{eyebrow}</p>
        <p class="mt-2 text-sm text-sidebar-foreground/80">{routeLabel}</p>
      </div>
    </Sidebar.Footer>
  </Sidebar.Sidebar>

  <Sidebar.Inset class="bg-muted/30">
    <div class="border-b bg-background/80 backdrop-blur">
      <div class="flex items-start gap-4 px-4 py-4 md:px-6">
        <Sidebar.Trigger class="mt-1 md:hidden" />
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-3">
            <p class="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
              {eyebrow}
            </p>
            <StatusBadge label={routeLabel} tone={routeTone} />
          </div>
          <h1 class="mt-4 text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            {title}
          </h1>
          <p class="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground md:text-[15px]">
            {copy}
          </p>
        </div>
      </div>
    </div>

    <ScrollArea class="flex-1">
      <div class="mx-auto w-full max-w-7xl p-4 md:p-6">
        {@render children?.()}
      </div>
    </ScrollArea>
  </Sidebar.Inset>
</Sidebar.Provider>
