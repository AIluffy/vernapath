<script lang="ts">
  import AlertCircleIcon from "@lucide/svelte/icons/alert-circle";
  import CheckCircle2Icon from "@lucide/svelte/icons/check-circle-2";
  import LoaderCircleIcon from "@lucide/svelte/icons/loader-circle";
  import { onDestroy } from "svelte";
  import type { ProductionLanguageToastModel } from "./production-language-action-model";

  interface Props {
    toastModel: ProductionLanguageToastModel | null;
  }

  const TOAST_CLEAR_DELAY_MS = 2600;

  let { toastModel }: Props = $props();
  let visible = $state(false);
  let clearTimer = $state<ReturnType<typeof setTimeout> | null>(null);

  const progressStyle = $derived(
    typeof toastModel?.progressPercent === "number"
      ? `--production-language-toast-progress: ${toastModel.progressPercent};`
      : "",
  );

  function clearToastTimer(): void {
    if (!clearTimer) {
      return;
    }

    clearTimeout(clearTimer);
    clearTimer = null;
  }

  $effect(() => {
    clearToastTimer();

    if (!toastModel) {
      visible = false;
      return;
    }

    visible = true;

    if (toastModel.kind === "success" || toastModel.kind === "error") {
      clearTimer = setTimeout(() => {
        visible = false;
        clearTimer = null;
      }, TOAST_CLEAR_DELAY_MS);
    }
  });

  onDestroy(clearToastTimer);
</script>

{#if visible && toastModel}
  <div
    class="production-language-toast"
    data-kind={toastModel.kind}
    role={toastModel.kind === "error" ? "alert" : "status"}
    aria-live="polite"
    style={progressStyle}
  >
    <span class="production-language-toast-icon" aria-hidden="true">
      {#if toastModel.kind === "success"}
        <CheckCircle2Icon class="size-4" />
      {:else if toastModel.kind === "error"}
        <AlertCircleIcon class="size-4" />
      {:else}
        <LoaderCircleIcon class="size-4" />
      {/if}
    </span>
    <span class="production-language-toast-message">{toastModel.message}</span>
    {#if toastModel.kind === "progress" && typeof toastModel.progressPercent === "number"}
      <span class="production-language-toast-track" aria-hidden="true">
        <span></span>
      </span>
    {/if}
  </div>
{/if}

<style>
  .production-language-toast {
    pointer-events: none;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.5rem;
    width: min(21rem, calc(100vw - 1.5rem));
    margin-top: 0.5rem;
    border: 1px solid hsl(var(--border) / 0.82);
    border-radius: 8px;
    padding: 0.62rem 0.7rem;
    background: hsl(var(--background) / 0.98);
    color: hsl(var(--foreground));
    box-shadow: 0 18px 38px -28px hsl(var(--foreground) / 0.5);
    backdrop-filter: blur(16px);
    animation: production-language-toast-in 150ms ease-out;
  }

  .production-language-toast[data-kind="success"] {
    border-color: hsl(160 68% 36% / 0.3);
  }

  .production-language-toast[data-kind="error"] {
    border-color: hsl(var(--destructive) / 0.35);
  }

  .production-language-toast-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.55rem;
    height: 1.55rem;
    border-radius: 999px;
    background: hsl(var(--muted) / 0.5);
    color: hsl(var(--primary));
  }

  .production-language-toast[data-kind="status"] .production-language-toast-icon,
  .production-language-toast[data-kind="progress"] .production-language-toast-icon {
    animation: production-language-spin 900ms linear infinite;
  }

  .production-language-toast[data-kind="success"] .production-language-toast-icon {
    background: hsl(160 68% 36% / 0.1);
    color: hsl(160 68% 30%);
  }

  .production-language-toast[data-kind="error"] .production-language-toast-icon {
    background: hsl(var(--destructive) / 0.1);
    color: hsl(var(--destructive));
  }

  .production-language-toast-message {
    min-width: 0;
    overflow: hidden;
    color: hsl(var(--foreground));
    font-size: 0.78rem;
    font-weight: 760;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .production-language-toast-track {
    grid-column: 1 / -1;
    overflow: hidden;
    height: 0.25rem;
    border-radius: 999px;
    background: hsl(var(--muted));
  }

  .production-language-toast-track span {
    display: block;
    width: calc(var(--production-language-toast-progress, 0) * 1%);
    height: 100%;
    border-radius: inherit;
    background: hsl(var(--primary));
    transition: width 160ms ease;
  }

  @keyframes production-language-toast-in {
    from {
      opacity: 0;
      transform: translateY(-0.2rem);
    }

    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes production-language-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
