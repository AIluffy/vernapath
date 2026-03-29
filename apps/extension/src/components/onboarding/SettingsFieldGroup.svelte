<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    description: string;
    children?: Snippet;
  }

  let { title, description, children }: Props = $props();
</script>

<section class="rounded-[20px] border border-slate-200 bg-white p-5">
  <div class="max-w-2xl">
    <h3 class="text-[18px] font-semibold leading-7 text-slate-900">{title}</h3>
    <p class="mt-2 text-sm leading-6 text-slate-600">{description}</p>
  </div>
  <div class="mt-5">
    {@render children?.()}
  </div>
</section>
