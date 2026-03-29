<script lang="ts">
  import type { DashboardPageRoute } from "~/lib/browser/dashboard-page";

  interface Props {
    activeRoute: DashboardPageRoute;
    onNavigate: (route: DashboardPageRoute) => void;
  }

  const navItems: Array<{ route: DashboardPageRoute; label: string; summary: string }> = [
    {
      route: "dashboard",
      label: "Dashboard",
      summary: "Operational home",
    },
    {
      route: "settings",
      label: "Settings",
      summary: "Native options landing",
    },
    {
      route: "onboarding",
      label: "Onboarding",
      summary: "First-run orientation",
    },
  ];

  let { activeRoute, onNavigate }: Props = $props();
</script>

<nav class="grid gap-2 md:grid-cols-3">
  {#each navItems as item (item.route)}
    <button
      class={`rounded-2xl border px-4 py-3 text-left transition ${
        activeRoute === item.route
          ? "border-stone-900 bg-stone-900 text-white shadow-float"
          : "border-stone-200/90 bg-white/80 text-stone-700 hover:border-stone-300 hover:bg-white"
      }`}
      type="button"
      onclick={() => onNavigate(item.route)}
    >
      <span class="block text-sm font-semibold">{item.label}</span>
      <span
        class={`mt-1 block text-xs ${
          activeRoute === item.route ? "text-stone-300" : "text-stone-500"
        }`}
      >
        {item.summary}
      </span>
    </button>
  {/each}
</nav>
