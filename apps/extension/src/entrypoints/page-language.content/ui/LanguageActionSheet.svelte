<script lang="ts">
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import XIcon from "@lucide/svelte/icons/x";
  import type { ProductionLanguageActionModel } from "./production-language-action-model";

  interface Props {
    isBusy: boolean;
    isOpen: boolean;
    model: ProductionLanguageActionModel;
    onClose: () => void;
    onPrimaryAction: () => void | Promise<void>;
    onSecondaryAction: () => void | Promise<void>;
  }

  let {
    isBusy,
    isOpen,
    model,
    onClose,
    onPrimaryAction,
    onSecondaryAction,
  }: Props = $props();

  const progressStyle = $derived(
    typeof model.progressPercent === "number"
      ? `--production-language-progress: ${model.progressPercent};`
      : "",
  );
</script>

{#if isOpen}
  <div
    class="production-language-sheet"
    data-state={model.state}
    role="dialog"
    aria-label={model.title}
  >
    <div class="production-language-sheet-head">
      <span class="production-language-badge" data-badge={model.badgeLabel}>
        {model.badgeLabel}
      </span>

      <button
        type="button"
        class="production-language-icon-button"
        aria-label="Close language action"
        onclick={onClose}
      >
        <XIcon class="size-4" />
      </button>
    </div>

    <div class="production-language-sheet-copy">
      <h2>{model.title}</h2>
      <p>{model.description}</p>
    </div>

    <div class="production-language-target-row">
      <span>Target</span>
      <strong>{model.targetLanguageLabel}</strong>
    </div>

    {#if typeof model.progressPercent === "number"}
      <div
        class="production-language-progress"
        role="progressbar"
        aria-label="Language action progress"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={model.progressPercent}
        style={progressStyle}
      >
        <span></span>
      </div>
    {/if}

    <div class="production-language-actions">
      <button
        type="button"
        class="production-language-primary"
        disabled={!model.canRunPrimaryAction || isBusy}
        onclick={() => {
          void onPrimaryAction();
        }}
      >
        <span>{isBusy && model.canRunPrimaryAction ? "Working..." : model.primaryLabel}</span>
        <ArrowRightIcon class="size-4" aria-hidden="true" />
      </button>

      {#if model.secondaryLabel}
        <button
          type="button"
          class="production-language-secondary"
          disabled={isBusy}
          onclick={() => {
            void onSecondaryAction();
          }}
        >
          {model.secondaryLabel}
        </button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .production-language-sheet {
    pointer-events: auto;
    display: grid;
    gap: 0.85rem;
    width: min(21rem, calc(100vw - 1.5rem));
    margin-top: 0.5rem;
    border: 1px solid hsl(var(--border) / 0.84);
    border-radius: 8px;
    padding: 0.82rem;
    background: hsl(var(--background) / 0.98);
    color: hsl(var(--foreground));
    box-shadow: 0 20px 46px -28px hsl(var(--foreground) / 0.48);
    backdrop-filter: blur(18px);
    animation: production-language-sheet-in 150ms ease-out;
  }

  .production-language-sheet-head,
  .production-language-actions,
  .production-language-target-row {
    display: flex;
    align-items: center;
  }

  .production-language-sheet-head {
    justify-content: space-between;
    gap: 0.75rem;
  }

  .production-language-badge {
    display: inline-flex;
    align-items: center;
    min-height: 1.45rem;
    border: 1px solid hsl(var(--border) / 0.78);
    border-radius: 999px;
    padding: 0 0.5rem;
    background: hsl(var(--muted) / 0.42);
    color: hsl(var(--foreground) / 0.78);
    font-size: 0.68rem;
    font-weight: 800;
    line-height: 1;
  }

  .production-language-badge[data-badge="Site"] {
    border-color: hsl(160 68% 36% / 0.28);
    background: hsl(160 68% 36% / 0.1);
    color: hsl(160 68% 28%);
  }

  .production-language-badge[data-badge="Local"] {
    border-color: hsl(var(--primary) / 0.28);
    background: hsl(var(--primary) / 0.1);
    color: hsl(var(--primary));
  }

  .production-language-badge[data-badge="Translate"] {
    border-color: hsl(212 72% 42% / 0.28);
    background: hsl(212 72% 42% / 0.1);
    color: hsl(212 72% 34%);
  }

  .production-language-badge[data-badge="Setup"] {
    border-color: hsl(38 92% 50% / 0.34);
    background: hsl(38 92% 50% / 0.12);
    color: hsl(32 85% 31%);
  }

  .production-language-badge[data-badge="Error"] {
    border-color: hsl(var(--destructive) / 0.34);
    background: hsl(var(--destructive) / 0.1);
    color: hsl(var(--destructive));
  }

  .production-language-icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.8rem;
    height: 1.8rem;
    border: 1px solid hsl(var(--border) / 0.72);
    border-radius: 8px;
    background: transparent;
    color: hsl(var(--muted-foreground));
    cursor: pointer;
  }

  .production-language-icon-button:hover {
    background: hsl(var(--muted) / 0.46);
    color: hsl(var(--foreground));
  }

  .production-language-sheet-copy {
    display: grid;
    gap: 0.35rem;
  }

  .production-language-sheet-copy h2,
  .production-language-sheet-copy p {
    margin: 0;
  }

  .production-language-sheet-copy h2 {
    color: hsl(var(--foreground));
    font-size: 1rem;
    font-weight: 800;
    line-height: 1.2;
  }

  .production-language-sheet-copy p {
    color: hsl(var(--muted-foreground));
    font-size: 0.78rem;
    line-height: 1.42;
  }

  .production-language-target-row {
    justify-content: space-between;
    gap: 0.75rem;
    min-height: 2.15rem;
    border: 1px solid hsl(var(--border) / 0.72);
    border-radius: 8px;
    padding: 0 0.65rem;
    background: hsl(var(--muted) / 0.24);
  }

  .production-language-target-row span {
    color: hsl(var(--muted-foreground));
    font-size: 0.72rem;
    font-weight: 700;
  }

  .production-language-target-row strong {
    min-width: 0;
    overflow: hidden;
    color: hsl(var(--foreground));
    font-size: 0.82rem;
    font-weight: 800;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .production-language-progress {
    overflow: hidden;
    height: 0.35rem;
    border-radius: 999px;
    background: hsl(var(--muted));
  }

  .production-language-progress span {
    display: block;
    width: calc(var(--production-language-progress, 0) * 1%);
    height: 100%;
    border-radius: inherit;
    background: hsl(var(--primary));
    transition: width 160ms ease;
  }

  .production-language-actions {
    gap: 0.5rem;
  }

  .production-language-primary,
  .production-language-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 0;
    min-height: 2.35rem;
    border-radius: 8px;
    padding: 0 0.72rem;
    font: inherit;
    font-size: 0.82rem;
    font-weight: 800;
    cursor: pointer;
  }

  .production-language-primary {
    flex: 1;
    gap: 0.42rem;
    border: 1px solid hsl(var(--primary));
    background: hsl(var(--primary));
    color: hsl(var(--primary-foreground));
  }

  .production-language-primary:disabled {
    border-color: hsl(var(--border));
    background: hsl(var(--muted));
    color: hsl(var(--muted-foreground));
    cursor: not-allowed;
  }

  .production-language-primary span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .production-language-secondary {
    border: 1px solid hsl(var(--border) / 0.82);
    background: transparent;
    color: hsl(var(--foreground));
  }

  .production-language-secondary:disabled {
    color: hsl(var(--muted-foreground));
    cursor: not-allowed;
  }

  @keyframes production-language-sheet-in {
    from {
      opacity: 0;
      transform: translateY(-0.25rem);
    }

    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
</style>
