<script lang="ts">
  interface Props {
    active: boolean;
    title: string;
    description: string;
    useCase: string;
    strategy: string;
    onSelect: () => void;
  }

  let { active, title, description, useCase, strategy, onSelect }: Props = $props();
</script>

<button
  class={`mode-card ${active ? "mode-card-active" : "mode-card-idle"}`}
  type="button"
  onclick={onSelect}
>
  <div class="flex items-center justify-between gap-3">
    <h3 class="text-lg font-semibold">{title}</h3>
    <span class={`step-pill ${active ? "step-pill-active" : "step-pill-idle"}`}>
      {active ? "Selected" : "Available"}
    </span>
  </div>

  <p class={`mt-4 text-sm leading-6 ${active ? "text-stone-200" : "text-stone-600"}`}>
    {description}
  </p>

  <div class={`mt-4 grid gap-3 text-sm ${active ? "text-stone-100" : "text-stone-700"}`}>
    <div>
      <p class="field-label">Best for</p>
      <p class="mt-2 leading-6">{useCase}</p>
    </div>
    <div>
      <p class="field-label">Provider strategy</p>
      <p class="mt-2 leading-6">{strategy}</p>
    </div>
  </div>
</button>
