<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    Card,
    CardContent,
    CardHeader,
  } from "~/components/ui/card/index.js";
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

<main class="min-h-screen bg-muted/30">
  <div class="mx-auto max-w-[1200px] px-4 py-6 md:px-8 md:py-10">
    <TopNav {appName} {onHelp} {onSkip} />

    <div class="mx-auto mt-8 max-w-[840px]">
      <ProgressStepper steps={[...steps]} {currentStep} />

      <Card class={`mt-5 border-border/70 shadow-sm ${glow ? "bg-card" : ""}`}>
        <CardHeader class="space-y-4">
          <div class="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {eyebrow}
          </div>
          <div>
            <h1 class="text-[32px] font-bold leading-[1.1] text-foreground md:text-[40px]">
              {title}
            </h1>
            <p class="mt-4 max-w-2xl text-[15px] leading-7 text-muted-foreground">{description}</p>
          </div>
        </CardHeader>

        <CardContent class="pt-0">
          <div class="mt-2">
            {@render children?.()}
          </div>

          {#if footer}
            <div class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
              {@render footer()}
            </div>
          {/if}
        </CardContent>
      </Card>
    </div>
  </div>
</main>
