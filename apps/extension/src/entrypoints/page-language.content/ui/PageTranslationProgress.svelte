<script lang="ts">
  import { onMount } from "svelte";
  import type { TranslationProgress } from "~/lib/domains/translation/types";
  import { subscribeLanguageStatus } from "~/lib/platform/messaging/content-handlers";
  import type { LanguageStatusMessage } from "~/lib/platform/messaging/protocol";
  import { createFloatingTranslationProgressModel } from "./launcher-helpers";
  import { readPageTranslationProgressTopOffset } from "./progress-overlay";

  interface Props {
    initialProgress?: TranslationProgress | null;
  }

  const TRANSLATION_PROGRESS_MIN_VISIBLE_MS = 700;

  let { initialProgress = null }: Props = $props();

  let translationProgress = $state<TranslationProgress | null>(null);
  let translationProgressVisibleSince = $state<number | null>(null);
  let translationProgressClearTimer = $state<ReturnType<typeof setTimeout> | null>(null);
  let topObstructionOffset = $state(0);
  let topOffsetAnimationFrame = $state<number | null>(null);

  const translationProgressModel = $derived(
    createFloatingTranslationProgressModel(translationProgress),
  );
  const translationProgressStyle = $derived(
    translationProgressModel
      ? `${translationProgressModel.style} --page-translation-progress-top-offset: ${topObstructionOffset}px;`
      : "",
  );

  function handleTranslationProgressStatus(payload: LanguageStatusMessage["payload"]): void {
    if (payload.translationProgress) {
      syncTopObstructionOffset();
      clearTranslationProgressClearTimer();
      markTranslationProgressVisible();
      translationProgress = payload.translationProgress;

      if (payload.translationProgress.state === "complete") {
        scheduleTranslationProgressClear();
      }

      return;
    }

    if (payload.status === "switching") {
      clearTranslationProgress();
      return;
    }

    if (payload.status === "success" || payload.status === "failed") {
      scheduleTranslationProgressClear();
    }
  }

  function getTranslationProgressNow(): number {
    return typeof performance === "undefined" ? Date.now() : performance.now();
  }

  function clearTranslationProgressClearTimer(): void {
    if (!translationProgressClearTimer) {
      return;
    }

    clearTimeout(translationProgressClearTimer);
    translationProgressClearTimer = null;
  }

  function clearTopOffsetAnimationFrame(): void {
    if (!topOffsetAnimationFrame) {
      return;
    }

    cancelAnimationFrame(topOffsetAnimationFrame);
    topOffsetAnimationFrame = null;
  }

  function syncTopObstructionOffset(): void {
    topObstructionOffset = readPageTranslationProgressTopOffset();
  }

  function scheduleTopObstructionOffsetSync(): void {
    if (topOffsetAnimationFrame) {
      return;
    }

    topOffsetAnimationFrame = requestAnimationFrame(() => {
      topOffsetAnimationFrame = null;
      syncTopObstructionOffset();
    });
  }

  function markTranslationProgressVisible(): void {
    translationProgressVisibleSince ??= getTranslationProgressNow();
  }

  function clearTranslationProgress(): void {
    clearTranslationProgressClearTimer();
    translationProgress = null;
    translationProgressVisibleSince = null;
  }

  function scheduleTranslationProgressClear(): void {
    if (!translationProgress) {
      clearTranslationProgress();
      return;
    }

    clearTranslationProgressClearTimer();
    const visibleSince = translationProgressVisibleSince ?? getTranslationProgressNow();
    translationProgressVisibleSince = visibleSince;
    const elapsedMs = getTranslationProgressNow() - visibleSince;
    const remainingMs = Math.max(0, TRANSLATION_PROGRESS_MIN_VISIBLE_MS - elapsedMs);

    translationProgressClearTimer = setTimeout(() => {
      clearTranslationProgress();
    }, remainingMs);
  }

  onMount(() => {
    const unsubscribe = subscribeLanguageStatus(handleTranslationProgressStatus);
    if (initialProgress) {
      handleTranslationProgressStatus({
        status: "fallback",
        translationProgress: initialProgress,
      });
    }
    syncTopObstructionOffset();
    window.addEventListener("resize", scheduleTopObstructionOffsetSync, { passive: true });
    window.addEventListener("scroll", scheduleTopObstructionOffsetSync, {
      capture: true,
      passive: true,
    });

    return () => {
      unsubscribe();
      clearTranslationProgressClearTimer();
      clearTopOffsetAnimationFrame();
      window.removeEventListener("resize", scheduleTopObstructionOffsetSync);
      window.removeEventListener("scroll", scheduleTopObstructionOffsetSync, { capture: true });
    };
  });
</script>

{#if translationProgressModel}
  <div
    class="page-translation-progress-ring"
    data-complete={translationProgressModel.complete ? "true" : "false"}
    role="progressbar"
    aria-label="Page translation progress"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={translationProgressModel.percentage}
    aria-valuetext={translationProgressModel.ariaValueText}
    style={translationProgressStyle}
  >
    <span class="page-translation-progress-ring-inner">
      <span class="page-translation-progress-percent">{translationProgressModel.percentage}%</span>
      <span class="page-translation-progress-count">{translationProgressModel.label}</span>
    </span>
    <span class="sr-only">{translationProgressModel.statusLabel}</span>
  </div>
{/if}

<style>
  .page-translation-progress-ring {
    position: fixed;
    top: calc(var(--page-translation-progress-top-offset, 0px) + 0.75rem);
    right: 0.75rem;
    z-index: 2147483647;
    isolation: isolate;
    display: grid;
    place-items: center;
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 999px;
    pointer-events: none;
    color: hsl(var(--foreground));
    background:
      conic-gradient(
        hsl(var(--primary)) calc(var(--launcher-translation-progress, 0) * 1%),
        hsl(var(--border) / 0.56) 0
      );
    box-shadow:
      0 14px 28px -22px hsl(var(--foreground) / 0.44),
      0 0 0 1px hsl(var(--border) / 0.72);
    animation: translation-progress-in 160ms ease-out;
  }

  .page-translation-progress-ring::before {
    content: "";
    position: absolute;
    inset: 0.28rem;
    border-radius: inherit;
    background: hsl(var(--background) / 0.97);
    box-shadow: inset 0 1px 0 hsl(var(--background) / 0.94);
  }

  .page-translation-progress-ring[data-complete="true"] {
    background:
      conic-gradient(
        hsl(var(--primary)) calc(var(--launcher-translation-progress, 100) * 1%),
        hsl(var(--primary) / 0.18) 0
      );
  }

  .page-translation-progress-ring-inner {
    position: relative;
    z-index: 1;
    display: grid;
    place-items: center;
    gap: 0.02rem;
    min-width: 0;
    text-align: center;
  }

  .page-translation-progress-percent {
    font-size: 0.72rem;
    font-weight: 800;
    line-height: 1;
    color: hsl(var(--foreground));
    font-variant-numeric: tabular-nums;
  }

  .page-translation-progress-count {
    font-size: 0.52rem;
    font-weight: 700;
    line-height: 1;
    color: hsl(var(--muted-foreground));
    font-variant-numeric: tabular-nums;
  }

  @keyframes translation-progress-in {
    from {
      opacity: 0;
      transform: translateY(-0.25rem) scale(0.94);
    }

    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
</style>
