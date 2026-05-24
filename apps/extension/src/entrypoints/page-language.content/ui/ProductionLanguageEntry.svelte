<script lang="ts">
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import LanguagesIcon from "@lucide/svelte/icons/languages";
  import type { ProductionLanguageActionModel } from "./production-language-action-model";

  interface Props {
    entryLabel: string;
    isOpen: boolean;
    model: ProductionLanguageActionModel;
    onToggle: () => void;
  }

  let { entryLabel, isOpen, model, onToggle }: Props = $props();
</script>

<button
  type="button"
  class="production-language-entry"
  data-state={model.state}
  aria-expanded={isOpen}
  aria-label={model.primaryLabel}
  onclick={onToggle}
>
  <span class="production-language-entry-icon" aria-hidden="true">
    <LanguagesIcon class="size-4" />
  </span>
  <span class="production-language-entry-label">{entryLabel}</span>
  <span class="production-language-entry-chevron" aria-hidden="true">
    <ChevronDownIcon class="size-3.5" />
  </span>
</button>

<style>
  .production-language-entry {
    pointer-events: auto;
    display: inline-grid;
    grid-template-columns: auto minmax(0, auto) auto;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
    max-width: min(14rem, calc(100vw - 1.5rem));
    min-height: 2.25rem;
    border: 1px solid hsl(var(--border) / 0.84);
    border-radius: 999px;
    padding: 0.38rem 0.5rem 0.38rem 0.42rem;
    background: hsl(var(--background) / 0.97);
    color: hsl(var(--foreground));
    box-shadow:
      0 12px 26px -20px hsl(var(--foreground) / 0.42),
      inset 0 1px 0 hsl(var(--background) / 0.94);
    font: inherit;
    cursor: pointer;
    backdrop-filter: blur(14px);
    transition:
      border-color 140ms ease,
      box-shadow 140ms ease,
      transform 140ms ease;
  }

  .production-language-entry:hover {
    transform: translateY(-1px);
    border-color: hsl(var(--primary) / 0.45);
    box-shadow:
      0 14px 30px -20px hsl(var(--foreground) / 0.5),
      inset 0 1px 0 hsl(var(--background) / 0.94);
  }

  .production-language-entry:focus-visible {
    outline: 2px solid hsl(var(--ring));
    outline-offset: 2px;
  }

  .production-language-entry[data-state="failed"] {
    border-color: hsl(var(--destructive) / 0.5);
  }

  .production-language-entry-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.55rem;
    height: 1.55rem;
    border-radius: 999px;
    background: hsl(var(--primary) / 0.1);
    color: hsl(var(--primary));
  }

  .production-language-entry-label {
    min-width: 0;
    overflow: hidden;
    color: hsl(var(--foreground));
    font-size: 0.82rem;
    font-weight: 700;
    line-height: 1;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .production-language-entry-chevron {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: hsl(var(--muted-foreground));
    transition: transform 140ms ease;
  }

  .production-language-entry[aria-expanded="true"] .production-language-entry-chevron {
    transform: rotate(180deg);
  }
</style>
