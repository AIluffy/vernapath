<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    eyebrow: string;
    title: string;
    description: string;
    sectionIndex?: number;
    sectionCount?: number;
    readinessLabel?: string;
    notice?: string;
    busyAction?: string;
    wide?: boolean;
    children?: Snippet;
  }

  let {
    eyebrow,
    title,
    description,
    sectionIndex,
    sectionCount,
    readinessLabel,
    notice = "",
    busyAction = "",
    wide = false,
    children,
  }: Props = $props();

  const noticeLabel = $derived(busyAction ? `${busyAction}: ${notice}` : notice);
</script>

<section class="settings-editor" data-wide={wide}>
  <header class="settings-editor-header">
    <div class="min-w-0 space-y-2">
      <p class="eyebrow">{eyebrow}</p>
      <div class="space-y-2">
        <h2 class="settings-editor-title">{title}</h2>
        <p class="settings-editor-description">{description}</p>
      </div>
    </div>

    <div class="settings-editor-meta">
      {#if sectionIndex && sectionCount}
        <p class="settings-editor-meta-label">
          Section {sectionIndex} / {sectionCount}
        </p>
      {/if}
      {#if readinessLabel}
        <p class="text-xs text-muted-foreground">{readinessLabel}</p>
      {/if}
    </div>
  </header>

  {#if notice}
    <div class="settings-editor-notice">
      {noticeLabel}
    </div>
  {/if}

  <div class="settings-editor-body">
    {@render children?.()}
  </div>
</section>
