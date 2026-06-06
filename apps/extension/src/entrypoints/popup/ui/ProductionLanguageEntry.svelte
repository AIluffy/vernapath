<script lang="ts">
  import AlertCircleIcon from "@lucide/svelte/icons/alert-circle";
  import CheckIcon from "@lucide/svelte/icons/check";
  import LoaderCircleIcon from "@lucide/svelte/icons/loader-circle";
  import type { ProductionLanguageOption } from "./production-language-controller.svelte";

  interface Props {
    isBusy: boolean;
    languageOptions: ProductionLanguageOption[];
    onLanguageSelect: (code: string) => void | Promise<void>;
  }

  let { isBusy, languageOptions, onLanguageSelect }: Props = $props();

  function getOptionErrorDetail(option: ProductionLanguageOption): string {
    return option.errorDetail?.trim() || "Unable to switch to this language.";
  }
</script>

<div class="production-language-list" role="listbox" aria-label="Choose page language">
  {#each languageOptions as option (option.code)}
    <button
      type="button"
      class="production-language-option"
      data-busy={option.busy}
      data-current={option.current}
      data-failed={option.failed}
      data-mode={option.mode}
      data-selected={option.selected}
      role="option"
      aria-selected={option.selected}
      disabled={isBusy && !option.busy}
      onclick={() => {
        void onLanguageSelect(option.code);
      }}
    >
      <span class="production-language-option-label">{option.label}</span>
      <span
        class="production-language-option-status"
        aria-hidden={!option.failed && !option.statusLabel && !option.selected}
        data-error-detail={option.failed ? getOptionErrorDetail(option) : undefined}
        data-has-error={option.failed ? "true" : undefined}
        aria-label={option.failed ? getOptionErrorDetail(option) : undefined}
      >
        {#if option.busy}
          <LoaderCircleIcon class="production-language-option-spinner size-3.5" />
        {:else if option.failed}
          <AlertCircleIcon class="size-3.5" />
        {:else if option.selected}
          <CheckIcon class="size-3.5" />
        {/if}

        {#if option.statusLabel}
          <span>{option.statusLabel}</span>
        {/if}
      </span>
    </button>
  {/each}

  {#if languageOptions.length === 0}
    <div class="production-language-option-empty">No languages available</div>
  {/if}
</div>

<style>
  .production-language-list {
    pointer-events: auto;
    position: relative;
    display: grid;
    gap: 0.1rem;
    min-width: 0;
    width: 100%;
    max-height: 17.25rem;
    overflow: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    border-radius: 7px;
    padding: 0.08rem;
    background: transparent;
    scrollbar-width: none;
  }

  .production-language-list::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }

  .production-language-option {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.44rem;
    min-height: 1.95rem;
    border: 0;
    border-radius: 6px;
    padding: 0 0.5rem 0 0.62rem;
    background: transparent;
    color: hsl(var(--foreground));
    font: inherit;
    cursor: pointer;
    text-align: left;
    transition:
      background-color 120ms ease,
      color 120ms ease;
  }

  .production-language-option:hover:not(:disabled),
  .production-language-option:focus-visible {
    outline: 0;
    background: hsl(var(--muted) / 0.7);
    color: hsl(var(--foreground));
  }

  .production-language-option[data-selected="true"] {
    background: hsl(var(--primary) / 0.09);
    color: hsl(var(--primary));
    font-weight: 780;
  }

  .production-language-option[data-current="true"]:not([data-selected="true"]) {
    color: hsl(var(--foreground));
    font-weight: 720;
  }

  :global(.production-language-option-spinner) {
    animation: production-language-spin 900ms linear infinite;
  }

  .production-language-option[data-failed="true"] {
    background: hsl(var(--destructive) / 0.08);
    color: hsl(var(--destructive));
  }

  .production-language-option:disabled {
    cursor: progress;
    opacity: 0.72;
  }

  .production-language-option-status {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    min-width: 1rem;
    color: currentColor;
    font-size: 0.7rem;
    font-weight: 820;
    line-height: 1;
  }

  .production-language-option-status[data-has-error="true"]:hover::after {
    position: absolute;
    z-index: 10;
    top: 50%;
    right: calc(100% + 0.42rem);
    width: max-content;
    max-width: 15rem;
    transform: translateY(-50%);
    border: 1px solid hsl(var(--destructive) / 0.24);
    border-radius: 6px;
    padding: 0.36rem 0.48rem;
    background: hsl(var(--popover));
    box-shadow: 0 10px 24px hsl(var(--foreground) / 0.16);
    color: hsl(var(--foreground));
    content: attr(data-error-detail);
    font-size: 0.72rem;
    font-weight: 680;
    line-height: 1.25;
    pointer-events: none;
    white-space: normal;
  }

  .production-language-option-label {
    min-width: 0;
    overflow: hidden;
    font-size: 0.82rem;
    line-height: 1.1;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .production-language-option-empty {
    min-height: 3.5rem;
    display: grid;
    place-items: center;
    padding: 0.65rem;
    color: hsl(var(--muted-foreground));
    font-size: 0.78rem;
    font-weight: 680;
  }

  @keyframes production-language-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
