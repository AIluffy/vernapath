<script lang="ts">
  import { Button } from "~/components/ui/button/index.js";

  interface Props {
    title: string;
    status: string;
    statusLabel: string;
    value: string;
    detail: string;
    busy: boolean;
    progressPercent: number;
    progressAriaLabel: string;
    cached: boolean;
    progressLabel?: string;
    elapsedLabel?: string;
    actionLabel?: string;
    loadingAction?: "initialize" | "retry" | "";
    onAction?: () => void | Promise<void>;
  }

  let {
    title,
    status,
    statusLabel,
    value,
    detail,
    busy,
    progressPercent,
    progressAriaLabel,
    cached,
    progressLabel,
    elapsedLabel = "",
    actionLabel,
    loadingAction = "",
    onAction,
  }: Props = $props();

  const buttonLabel = $derived.by(() => {
    if (!loadingAction) {
      return actionLabel;
    }

    return loadingAction === "retry" ? "Retrying..." : "Loading...";
  });
</script>

<div class="launcher-webllm-load" data-status={status}>
  <div class="launcher-webllm-load-header">
    <span class="launcher-webllm-load-title">{title}</span>
    <span class="launcher-webllm-status-pill">{statusLabel}</span>
  </div>

  <p class="launcher-webllm-model" title={value}>
    {value}
  </p>

  <p class="launcher-webllm-detail">
    {detail}
  </p>

  {#if busy}
    <div class="launcher-webllm-progress">
      <div
        class="launcher-webllm-progress-track"
        aria-label={progressAriaLabel}
        aria-valuemax="100"
        aria-valuemin="0"
        aria-valuenow={progressPercent}
        role="progressbar"
      >
        <span
          class="launcher-webllm-progress-fill"
          style={`--launcher-webllm-progress: ${progressPercent}%`}
        ></span>
      </div>
      <div class="launcher-webllm-progress-copy">
        <span>{progressLabel ?? "Loading"}</span>
        <span>
          {progressPercent}%{elapsedLabel ? ` - ${elapsedLabel}` : ""}
        </span>
      </div>
    </div>
  {/if}

  <div class="launcher-webllm-load-footer">
    <span>{cached ? "Cached locally" : "Download required"}</span>

    {#if actionLabel && onAction}
      <Button
        type="button"
        variant="outline"
        class="launcher-webllm-load-button h-8 rounded-[10px] px-3 text-[0.74rem]"
        disabled={Boolean(loadingAction)}
        onclick={onAction}
      >
        {buttonLabel}
      </Button>
    {/if}
  </div>
</div>

<style>
  .launcher-webllm-load {
    display: grid;
    gap: 0.5rem;
    min-width: 0;
    padding: 0.68rem;
    border: 1px solid hsl(var(--border) / 0.82);
    border-radius: 0.72rem;
    background: hsl(var(--muted) / 0.18);
  }

  .launcher-webllm-load-header,
  .launcher-webllm-load-footer,
  .launcher-webllm-progress-copy {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.55rem;
    min-width: 0;
  }

  .launcher-webllm-load-title {
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1.2;
    color: hsl(var(--foreground));
  }

  .launcher-webllm-status-pill {
    display: inline-flex;
    align-items: center;
    max-width: 9rem;
    min-height: 1.35rem;
    padding: 0.15rem 0.42rem;
    border-radius: 999px;
    border: 1px solid hsl(var(--border) / 0.8);
    background: hsl(var(--background) / 0.78);
    color: hsl(var(--muted-foreground));
    font-size: 0.64rem;
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
  }

  .launcher-webllm-load[data-status="ready"] .launcher-webllm-status-pill {
    border-color: hsl(var(--primary) / 0.35);
    color: hsl(var(--primary));
  }

  .launcher-webllm-load[data-status="error"] .launcher-webllm-status-pill,
  .launcher-webllm-load[data-status="unsupported"] .launcher-webllm-status-pill {
    border-color: hsl(var(--destructive) / 0.35);
    color: hsl(var(--destructive));
  }

  .launcher-webllm-load[data-status="initializing"] .launcher-webllm-status-pill,
  .launcher-webllm-load[data-status="warming-up"] .launcher-webllm-status-pill {
    border-color: hsl(var(--primary) / 0.28);
    color: hsl(var(--foreground));
  }

  .launcher-webllm-model,
  .launcher-webllm-detail {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .launcher-webllm-model {
    font-size: 0.73rem;
    font-weight: 650;
    line-height: 1.35;
    color: hsl(var(--foreground));
  }

  .launcher-webllm-detail {
    font-size: 0.68rem;
    line-height: 1.45;
    color: hsl(var(--muted-foreground));
  }

  .launcher-webllm-progress {
    display: grid;
    gap: 0.35rem;
    min-width: 0;
  }

  .launcher-webllm-progress-track {
    width: 100%;
    height: 0.42rem;
    overflow: hidden;
    border-radius: 999px;
    background: hsl(var(--border) / 0.7);
  }

  .launcher-webllm-progress-fill {
    display: block;
    width: var(--launcher-webllm-progress, 0%);
    height: 100%;
    border-radius: inherit;
    background: hsl(var(--primary));
    transition: width 180ms ease;
  }

  .launcher-webllm-progress-copy,
  .launcher-webllm-load-footer {
    font-size: 0.66rem;
    font-weight: 600;
    line-height: 1.35;
    color: hsl(var(--muted-foreground));
  }

  :global(.launcher-webllm-load-button) {
    flex: 0 0 auto;
    background: hsl(var(--background));
  }
</style>
