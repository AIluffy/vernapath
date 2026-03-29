<script lang="ts">
  export interface RadioOption {
    value: string;
    label: string;
    description: string;
    badgeLabel?: string;
  }

  interface Props {
    name: string;
    value: string;
    options: RadioOption[];
    columns?: 1 | 2;
    onChange?: (value: string) => void;
  }

  let { name, value, options, columns = 1, onChange }: Props = $props();
</script>

<div class={`grid gap-3 ${columns === 2 ? "md:grid-cols-2" : ""}`}>
  {#each options as option (option.value)}
    <label
      class={`group block rounded-2xl border bg-white p-4 transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 ${value === option.value ? "border-indigo-300 bg-indigo-50/70 shadow-[0_18px_45px_-30px_rgba(79,70,229,0.45)]" : "border-slate-200"}`}
    >
      <input
        class="sr-only"
        type="radio"
        {name}
        checked={value === option.value}
        onchange={() => onChange?.(option.value)}
      />
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="text-sm font-semibold text-slate-900">{option.label}</div>
          <p class="mt-1 text-sm leading-6 text-slate-600">{option.description}</p>
        </div>
        <span
          class={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border transition ${value === option.value ? "border-indigo-400 bg-indigo-500" : "border-slate-300 bg-white"}`}
        >
          <span
            class={`h-2 w-2 rounded-full bg-white ${value === option.value ? "" : "hidden"}`}
          ></span>
        </span>
      </div>
      {#if option.badgeLabel}
        <div class="mt-3">
          <span class="inline-flex rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700 ring-1 ring-indigo-200">
            {option.badgeLabel}
          </span>
        </div>
      {/if}
    </label>
  {/each}
</div>
