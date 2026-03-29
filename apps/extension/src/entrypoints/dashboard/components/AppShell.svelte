<script lang="ts">
  import type { Snippet } from "svelte";
  import type { DashboardPageRoute } from "~/lib/browser/dashboard-page";
  import TopNav from "./TopNav.svelte";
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
</script>

<main class="app-shell">
  <div class="mx-auto flex w-full max-w-7xl flex-col gap-5">
    <section class="card-surface overflow-hidden p-0">
      <div class="border-b border-stone-200/80 bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.22),transparent_32%),radial-gradient(circle_at_top_right,rgba(41,37,36,0.08),transparent_28%),linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,244,236,0.94))] px-5 py-6 md:px-7">
        <div class="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div class="max-w-3xl">
            <div class="flex flex-wrap items-center gap-3">
              <p class="eyebrow">{eyebrow}</p>
              <StatusBadge label={routeLabel} tone={routeTone} />
            </div>
            <h1 class="panel-title mt-4 text-3xl md:text-4xl">{title}</h1>
            <p class="panel-copy mt-4 max-w-2xl text-[15px] leading-7">{copy}</p>
          </div>

          <div class="w-full max-w-2xl">
            <TopNav {activeRoute} {onNavigate} />
          </div>
        </div>
      </div>

      <div class="bg-[linear-gradient(180deg,rgba(250,250,249,0.9),rgba(248,244,236,0.72))] px-5 py-5 md:px-7">
        {@render children?.()}
      </div>
    </section>
  </div>
</main>
