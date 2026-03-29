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

<div class="overflow-x-auto pb-1">
  <div class="flex min-w-max items-center gap-3">
    {#each steps as step, index (step.id)}
      <div class="flex items-center gap-3">
        <div class="flex items-center gap-3">
          <div
            class={`flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold transition ${step.id < currentStep ? "border-emerald-200 bg-emerald-50 text-emerald-700" : step.id === currentStep ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-400"}`}
          >
            {step.id}
          </div>
          <div class="min-w-[92px]">
            <div
              class={`text-[11px] font-semibold uppercase tracking-[0.16em] ${step.id === currentStep ? "text-indigo-600" : "text-slate-400"}`}
            >
              Step {step.id}
            </div>
            <div class={`text-sm font-medium ${step.id <= currentStep ? "text-slate-900" : "text-slate-500"}`}>
              {step.label}
            </div>
          </div>
        </div>

        {#if index < steps.length - 1}
          <div class="h-px w-10 rounded-full bg-slate-200 md:w-14"></div>
        {/if}
      </div>
    {/each}
  </div>
</div>
