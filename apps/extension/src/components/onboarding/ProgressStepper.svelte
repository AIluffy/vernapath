<script lang="ts">
  import { Progress } from "~/components/ui/progress/index.js";

  interface Step {
    id: number;
    label: string;
  }

  interface Props {
    steps: Step[];
    currentStep: number;
  }

  let { steps, currentStep }: Props = $props();
  const progress = $derived(((currentStep - 1) / Math.max(steps.length - 1, 1)) * 100);
</script>

<div class="space-y-4 overflow-x-auto pb-1">
  <Progress class="h-2" value={progress} />
  <div class="flex min-w-max items-center gap-3">
    {#each steps as step, index (step.id)}
      <div class="flex items-center gap-3">
        <div class="flex items-center gap-3">
          <div
            class={`flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold transition ${step.id < currentStep ? "border-primary/20 bg-primary/10 text-primary" : step.id === currentStep ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground"}`}
          >
            {step.id}
          </div>
          <div class="min-w-[92px]">
            <div
              class={`text-[11px] font-semibold uppercase tracking-[0.16em] ${step.id === currentStep ? "text-primary" : "text-muted-foreground"}`}
            >
              Step {step.id}
            </div>
            <div class={`text-sm font-medium ${step.id <= currentStep ? "text-foreground" : "text-muted-foreground"}`}>
              {step.label}
            </div>
          </div>
        </div>

        {#if index < steps.length - 1}
          <div class="h-px w-10 rounded-full bg-border md:w-14"></div>
        {/if}
      </div>
    {/each}
  </div>
</div>
