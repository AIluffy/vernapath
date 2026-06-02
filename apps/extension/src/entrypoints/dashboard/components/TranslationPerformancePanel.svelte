<script lang="ts">
  import Activity from "@lucide/svelte/icons/activity";
  import StatusBadge from "./StatusBadge.svelte";
  import type { DashboardSummary } from "../lib/dashboard-summary-types";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../lib/dashboard-i18n";

  interface Props {
    value: DashboardSummary["translationPerformance"];
    i18n?: DashboardTranslator;
  }

  let { value, i18n = DEFAULT_DASHBOARD_TRANSLATOR }: Props = $props();

  function formatDuration(valueMs: number): string {
    if (!Number.isFinite(valueMs) || valueMs <= 0) {
      return "0 ms";
    }

    if (valueMs >= 1000) {
      return `${(valueMs / 1000).toFixed(valueMs >= 10_000 ? 0 : 1)} s`;
    }

    return `${Math.round(valueMs)} ms`;
  }

  function formatPercent(valueRatio: number): string {
    if (!Number.isFinite(valueRatio) || valueRatio <= 0) {
      return "0%";
    }

    return `${Math.round(valueRatio * 100)}%`;
  }

  function formatTime(valueDate: string): string {
    const date = new Date(valueDate);
    return Number.isNaN(date.getTime()) ? valueDate : date.toLocaleTimeString();
  }

  function getScopeLabel(): string {
    if (!value.hasSamples) {
      return i18n.t("performance.scope.noSamples");
    }

    return value.scope === "current-site"
      ? i18n.t("performance.scope.currentSite")
      : i18n.t("performance.scope.recent");
  }

  function getStatusTone(status: "success" | "failed"): "success" | "warning" {
    return status === "success" ? "success" : "warning";
  }
</script>

<section class="translation-performance-panel" aria-label={i18n.t("performance.aria")}>
  <div class="translation-performance-header">
    <div class="translation-performance-heading">
      <div class="translation-performance-icon" aria-hidden="true">
        <Activity class="size-4" />
      </div>
      <div>
        <h2>{i18n.t("performance.title")}</h2>
        <p>{value.siteHost ?? i18n.t("performance.noRun")}</p>
      </div>
    </div>
    <StatusBadge label={getScopeLabel()} tone={value.scope === "current-site" ? "success" : "neutral"} />
  </div>

  <div class="translation-performance-metrics">
    <div>
      <span>{i18n.t("performance.latestTotal")}</span>
      <strong>{formatDuration(value.latest?.totalDurationMs ?? 0)}</strong>
    </div>
    <div>
      <span>{i18n.t("performance.avgProvider")}</span>
      <strong>{formatDuration(value.averageProviderDurationMs)}</strong>
    </div>
    <div>
      <span>{i18n.t("performance.cacheHit")}</span>
      <strong>{formatPercent(value.cacheHitRate)}</strong>
    </div>
    <div>
      <span>{i18n.t("performance.success")}</span>
      <strong>{formatPercent(value.successRate)}</strong>
    </div>
  </div>

  <div class="translation-performance-history">
    {#if value.recent.length === 0}
      <p>{i18n.t("performance.empty")}</p>
    {:else}
      {#each value.recent as sample (sample.startedAt + sample.siteHost + sample.providerId)}
        <div class="translation-performance-row">
          <div>
            <div class="translation-performance-row-title">
              <strong>{sample.providerId}</strong>
              <StatusBadge label={sample.status} tone={getStatusTone(sample.status)} />
            </div>
            <span>
              {sample.targetLanguage} · {i18n.t("performance.nodes", {
                count: sample.translatedNodes,
              })} · {formatTime(sample.completedAt)}
            </span>
          </div>
          <div class="translation-performance-row-values">
            <span>{formatDuration(sample.totalDurationMs)}</span>
            <span>{i18n.t("performance.provider", {
              duration: formatDuration(sample.providerDurationMs),
            })}</span>
            <span>{i18n.t("performance.cache", {
              hits: sample.cacheHits,
              total: sample.cacheHits + sample.cacheMisses,
            })}</span>
          </div>
        </div>
      {/each}
    {/if}
  </div>
</section>
