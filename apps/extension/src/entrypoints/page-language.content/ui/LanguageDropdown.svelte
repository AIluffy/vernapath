<script lang="ts">
  import type { ResolvedLanguageEntry } from "~/modules/language/types";

  interface Props {
    options?: ResolvedLanguageEntry[];
    value?: string;
    disabled?: boolean;
  }

  let {
    options = [],
    value = $bindable(""),
    disabled = false,
  }: Props = $props();
</script>

<label class="flex flex-col gap-2 text-sm font-medium text-stone-700">
  <span>Target language</span>
  <select
    bind:value
    class="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-sand-500 focus:ring-2 focus:ring-sand-200"
    {disabled}
  >
    {#each options as option (option.code)}
      <option value={option.code}>
        {option.label} · {option.mode}{option.active ? " · current" : ""}
      </option>
    {/each}
  </select>
</label>
