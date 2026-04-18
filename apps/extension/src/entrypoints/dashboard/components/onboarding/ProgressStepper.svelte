<script lang="ts">
  interface Step {
    id: number;
    label: string;
  }

  interface Props {
    steps: Step[];
    currentStep: number;
  }

  let { steps, currentStep }: Props = $props();
</script>

{#if steps.length === 0}
  <div class="text-sm text-muted-foreground">No steps</div>
{:else}
  <div class="flex items-center gap-2 overflow-x-auto no-scrollbar">
    {#each steps as step (step.id)}
      <div
        class={`flex min-w-[108px] flex-1 items-center gap-2 rounded-2xl border px-2.5 py-2 transition ${step.id < currentStep ? "border-primary/20 bg-primary/5 text-foreground" : step.id === currentStep ? "border-primary/40 bg-primary/10 text-foreground" : "border-border/70 bg-background/70 text-muted-foreground"}`}
      >
        <div
          class={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition ${step.id < currentStep ? "bg-primary/12 text-primary" : step.id === currentStep ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
        >
          {step.id}
        </div>
        <div class="min-w-0">
          <div class="truncate text-[12px] font-medium">{step.label}</div>
        </div>
      </div>
    {/each}
  </div>
{/if}
