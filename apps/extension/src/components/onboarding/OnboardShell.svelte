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
    onHelp,
    onSkip,
    children,
    footer,
  }: Props = $props();
</script>

<main class="h-[100dvh] overflow-hidden bg-muted/30">
  <div class="mx-auto flex h-full max-w-[980px] flex-col px-4 py-4 md:px-6 md:py-5">
    <div class="shrink-0">
      <TopNav {appName} {onHelp} {onSkip} />
    </div>

    <div class="mt-3 shrink-0 rounded-[22px] bg-background/88 p-3 shadow-sm ring-1 ring-border/60 backdrop-blur">
      <ProgressStepper steps={[...steps]} {currentStep} />
    </div>

    <section class="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] bg-background/94 shadow-[0_18px_48px_-32px_rgba(15,23,42,0.28)] ring-1 ring-border/60">
      <div class="shrink-0 px-5 py-4 md:px-6 md:py-5">
        <div class="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {eyebrow}
        </div>
        <div class="mt-2">
          <h1 class="text-[24px] font-semibold leading-tight text-foreground md:text-[28px]">
            {title}
          </h1>
          <p class="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
      </div>

      {#key currentStep}
        <div class="min-h-0 flex-1 overflow-hidden px-5 pb-4 md:px-6 md:pb-5">
          <div class="h-full overflow-y-auto pr-1">
            {@render children?.()}
          </div>
        </div>
      {/key}

      {#if footer}
        <div class="shrink-0 border-t border-border/50 bg-background/96 px-5 py-3 md:px-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            {@render footer()}
          </div>
        </div>
      {/if}
    </section>
  </div>
</main>
