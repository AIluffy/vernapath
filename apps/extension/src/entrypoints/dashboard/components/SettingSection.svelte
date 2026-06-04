<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import type { Snippet } from "svelte";

  interface Props {
    title?: string;
    description?: string;
    footer?: Snippet;
    collapsible?: boolean;
    defaultCollapsed?: boolean;
    children?: Snippet;
  }

  let {
    title,
    description,
    footer,
    collapsible = false,
    defaultCollapsed = false,
    children,
  }: Props = $props();
  let collapsed = $derived(defaultCollapsed);

  const hasHeader = $derived(Boolean(title || description));
</script>

<section class="setting-section" data-collapsed={collapsed}>
  {#if hasHeader}
    <header class="setting-section-header">
      <div class="setting-section-heading">
        {#if title}
          <h2>{title}</h2>
        {/if}
        {#if description}
          <p>{description}</p>
        {/if}
      </div>

      {#if collapsible}
        <button
          class="setting-section-toggle"
          type="button"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "展开分组" : "收起分组"}
          onclick={() => (collapsed = !collapsed)}
        >
          <ChevronDown class="size-4" />
        </button>
      {/if}
    </header>
  {/if}

  {#if !collapsed}
    <div class="setting-section-body">
      {@render children?.()}
    </div>

    {#if footer}
      <footer class="setting-section-footer">
        {@render footer()}
      </footer>
    {/if}
  {/if}
</section>
