<script lang="ts">
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import LanguagesIcon from "@lucide/svelte/icons/languages";
  import { Button } from "~/components/ui/button/index.js";
  import type { LanguageUiStatus } from "~/lib/domains/language/types";
  import LauncherStatusBadge from "./LauncherStatusBadge.svelte";

  interface Props {
    activeLanguage: string;
    choiceCountLabel: string;
    isExpanded: boolean;
    status: LanguageUiStatus;
    switchModeLabel: string;
    onDragStart: (event: PointerEvent) => void;
    onToggle: () => void;
  }

  let {
    activeLanguage,
    choiceCountLabel,
    isExpanded,
    status,
    switchModeLabel,
    onDragStart,
    onToggle,
  }: Props = $props();
</script>

<Button
  type="button"
  variant="outline"
  aria-expanded={isExpanded}
  class="floating-launcher-trigger floating-launcher-drag-handle group h-auto w-[min(22rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] items-stretch justify-start overflow-hidden rounded-[17px] border border-border/85 bg-background/96 p-0 text-left shadow-[0_16px_28px_-24px_rgba(15,23,42,0.34)] backdrop-blur-xl transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_18px_36px_-24px_rgba(15,23,42,0.42)]"
  onpointerdown={onDragStart}
  onclick={onToggle}
>
  <div class="floating-launcher-trigger-shell">
    <div class="floating-launcher-mark">
      <LanguagesIcon class="size-4.5" />
    </div>

    <div class="floating-launcher-copy">
      <div class="floating-launcher-title-row">
        <p class="floating-launcher-title">{activeLanguage}</p>
        <LauncherStatusBadge {status} />
      </div>

      <div class="floating-launcher-chip-row" aria-label="Launcher summary">
        <span class="floating-launcher-chip">Mode: {switchModeLabel}</span>
        <span class="floating-launcher-chip">{choiceCountLabel}</span>
      </div>
    </div>

    <div class="floating-launcher-chevron-shell" aria-hidden="true">
      <ChevronDownIcon
        class={`size-4 text-foreground transition-transform duration-200 ${
          isExpanded ? "rotate-180" : ""
        }`}
      />
    </div>
  </div>
</Button>

<style>
  :global(.floating-launcher-trigger) {
    position: relative;
    isolation: isolate;
    background:
      linear-gradient(180deg, hsl(var(--background)), hsl(var(--background) / 0.98));
  }

  :global(.floating-launcher-trigger::after) {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 0;
    background:
      linear-gradient(90deg, hsl(var(--primary) / 0.1), transparent 34%),
      linear-gradient(180deg, transparent, hsl(var(--foreground) / 0.02));
    opacity: 0.95;
    pointer-events: none;
  }

  .floating-launcher-trigger-shell {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0.75rem;
    width: 100%;
    padding: 0.7rem 0.8rem;
    align-items: center;
  }

  :global(.floating-launcher-drag-handle) {
    cursor: grab;
    touch-action: none;
  }

  :global(.floating-launcher-root[data-dragging="true"] .floating-launcher-drag-handle) {
    cursor: grabbing;
  }

  .floating-launcher-copy {
    display: grid;
    gap: 0.35rem;
    min-width: 0;
  }

  .floating-launcher-title-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    justify-content: space-between;
  }

  .floating-launcher-title {
    margin: 0;
    min-width: 0;
    font-size: 0.94rem;
    font-weight: 700;
    line-height: 1.15;
    color: hsl(var(--foreground));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .floating-launcher-chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    min-width: 0;
  }

  .floating-launcher-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.9rem;
    border: 1px solid hsl(var(--primary) / 0.16);
    background:
      linear-gradient(180deg, hsl(var(--primary) / 0.08), hsl(var(--background)));
    color: hsl(var(--primary));
    box-shadow:
      inset 0 1px 0 hsl(var(--background) / 0.92),
      0 6px 12px -12px hsl(var(--primary) / 0.65);
  }

  .floating-launcher-chip {
    display: inline-flex;
    align-items: center;
    min-width: 0;
    padding: 0.18rem 0.45rem;
    border: 1px solid hsl(var(--border) / 0.82);
    border-radius: 999px;
    background: hsl(var(--muted) / 0.4);
    color: hsl(var(--foreground) / 0.82);
    font-size: 0.66rem;
    font-weight: 600;
    line-height: 1.1;
    letter-spacing: 0.02em;
    text-transform: capitalize;
    white-space: nowrap;
  }

  .floating-launcher-chevron-shell {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 1.9rem;
    border: 1px solid hsl(var(--border) / 0.84);
    border-radius: 0.8rem;
    background: hsl(var(--background));
    box-shadow: inset 0 1px 0 hsl(var(--background) / 0.96);
  }

  @media (max-width: 420px) {
    .floating-launcher-trigger-shell {
      grid-template-columns: auto minmax(0, 1fr);
    }

    .floating-launcher-chevron-shell {
      grid-column: 2;
      justify-self: end;
    }

    .floating-launcher-title-row {
      min-width: 0;
    }
  }
</style>
