<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    description: string;
    children?: Snippet;
  }

  let { title, description, children }: Props = $props();
</script>

<section class="setting-section">
  <header class="setting-section-header">
    <h2>{title}</h2>
    <p>{description}</p>
  </header>

  <div class="setting-section-body">
    {@render children?.()}
  </div>
</section>
