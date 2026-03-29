<script lang="ts">
  import type { Snippet } from "svelte";
  import type { OnboardingStep } from "~/lib/shared/onboarding";
  import ProgressStepper from "./ProgressStepper.svelte";
  import TopNav from "./TopNav.svelte";

  interface Props {
    appName: string;
    eyebrow: string;
    title: string;
    description: string;
    steps: readonly OnboardingStep[];
    currentStep: number;
    glow?: boolean;
    onHelp?: () => void;
    onSkip?: () => void;
    children?: Snippet;
    footer?: Snippet;
  }

  let {
    appName,
    eyebrow,
    title,
    description,
    steps,
    currentStep,
    glow = false,
    onHelp,
    onSkip,
    children,
    footer,
  }: Props = $props();
</script>

<main class="min-h-screen bg-[#F8FAFC]">
  <div class="mx-auto max-w-[1200px] px-4 py-6 md:px-8 md:py-10">
    <TopNav {appName} {onHelp} {onSkip} />

    <div class="mx-auto mt-8 max-w-[840px]">
      <ProgressStepper steps={[...steps]} {currentStep} />

      <section
        class={`relative mt-5 overflow-hidden rounded-[24px] border border-slate-200 bg-white p-6 shadow-[0_36px_90px_-60px_rgba(15,23,42,0.22)] md:p-8 ${glow ? "bg-[radial-gradient(circle_at_top_left,rgba(139,92,246,0.14),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(6,182,212,0.12),transparent_28%),linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)]" : ""}`}
      >
        {#if glow}
          <div class="pointer-events-none absolute -top-12 left-8 h-28 w-28 rounded-full bg-violet-300/20 blur-3xl"></div>
          <div class="pointer-events-none absolute bottom-0 right-12 h-24 w-24 rounded-full bg-cyan-300/20 blur-3xl"></div>
        {/if}

        <div class="relative">
          <div class="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            {eyebrow}
          </div>
          <h1 class="mt-3 text-[32px] font-bold leading-[1.1] text-slate-950 md:text-[40px]">
            {title}
          </h1>
          <p class="mt-4 max-w-2xl text-[15px] leading-7 text-slate-600">{description}</p>

          <div class="mt-8">
            {@render children?.()}
          </div>

          {#if footer}
            <div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
              {@render footer()}
            </div>
          {/if}
        </div>
      </section>
    </div>
  </div>
</main>
