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

  type PerformanceSample = DashboardSummary["translationPerformance"]["recent"][number];

  let { value, i18n = DEFAULT_DASHBOARD_TRANSLATOR }: Props = $props();

  const chartSamples = $derived(value.recent.slice().reverse());
  const maxChartDurationMs = $derived.by(() =>
    Math.max(1, ...chartSamples.map((sample) => sample.totalDurationMs)),
  );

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

  function formatChartTime(valueDate: string): string {
    const date = new Date(valueDate);
    return Number.isNaN(date.getTime())
      ? valueDate
      : date.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
  }

  function getScopeLabel(): string {
    if (!value.hasSamples) {
      return i18n.t("performance.scope.noSamples");
    }

    return value.scope === "current-site"
      ? i18n.t("performance.scope.currentSite")
      : i18n.t("performance.scope.recent");
  }

  function getBarHeight(sample: PerformanceSample): string {
    if (sample.totalDurationMs <= 0) {
      return "0%";
    }

    return `${Math.max(6, (sample.totalDurationMs / maxChartDurationMs) * 100)}%`;
  }

  function getDurationSegmentPercent(durationMs: number, totalMs: number): string {
    if (durationMs <= 0 || totalMs <= 0) {
      return "0%";
    }

    return `${Math.min(100, (durationMs / totalMs) * 100)}%`;
  }

  function getOtherDuration(sample: PerformanceSample): number {
    return Math.max(
      0,
      sample.totalDurationMs -
        sample.providerDurationMs -
        sample.domTranslationDurationMs -
        sample.routePlanningDurationMs,
    );
  }

  function getSampleTitle(sample: PerformanceSample): string {
    return [
      sample.providerId,
      sample.status,
      `${formatDuration(sample.totalDurationMs)} total`,
      `${formatDuration(sample.providerDurationMs)} provider`,
      `${sample.cacheHits}/${sample.cacheHits + sample.cacheMisses} cache`,
    ].join(" · ");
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

  {#if !value.hasSamples}
    <div class="translation-performance-empty">
      <h3>{i18n.t("performance.empty.title")}</h3>
      <p>{i18n.t("performance.empty.description")}</p>
    </div>
  {:else}
    <div class="translation-performance-metrics">
      <div>
        <span>{i18n.t("performance.latestTotal")}</span>
        <strong>{formatDuration(value.latest?.totalDurationMs ?? 0)}</strong>
      </div>
      <div>
        <span>{i18n.t("performance.avgTotal")}</span>
        <strong>{formatDuration(value.averageTotalDurationMs)}</strong>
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

    <div class="translation-performance-chart-card">
      <div class="translation-performance-chart-header">
        <div>
          <span>{i18n.t("performance.chart.recent")}</span>
          <strong>{formatDuration(maxChartDurationMs)}</strong>
        </div>
        <div class="translation-performance-chart-legend" aria-hidden="true">
          <span data-kind="provider">{i18n.t("performance.chart.provider")}</span>
          <span data-kind="dom">{i18n.t("performance.chart.dom")}</span>
          <span data-kind="route">{i18n.t("performance.chart.route")}</span>
          <span data-kind="other">{i18n.t("performance.chart.other")}</span>
        </div>
      </div>

      <div class="translation-performance-chart" aria-label={i18n.t("performance.chart.aria")}>
        <div class="translation-performance-chart-scale" aria-hidden="true">
          <span>{formatDuration(maxChartDurationMs)}</span>
          <span>{formatDuration(maxChartDurationMs / 2)}</span>
          <span>0</span>
        </div>

        <div class="translation-performance-chart-plot">
          {#each chartSamples as sample (sample.startedAt + sample.siteHost + sample.providerId)}
            <div class="translation-performance-chart-item">
              <div class="translation-performance-chart-track">
                <div
                  class="translation-performance-chart-bar"
                  data-status={sample.status}
                  style={`height: ${getBarHeight(sample)}`}
                  title={getSampleTitle(sample)}
                >
                  <span
                    class="translation-performance-chart-segment"
                    data-kind="provider"
                    style={`height: ${getDurationSegmentPercent(sample.providerDurationMs, sample.totalDurationMs)}`}
                  ></span>
                  <span
                    class="translation-performance-chart-segment"
                    data-kind="dom"
                    style={`height: ${getDurationSegmentPercent(sample.domTranslationDurationMs, sample.totalDurationMs)}`}
                  ></span>
                  <span
                    class="translation-performance-chart-segment"
                    data-kind="route"
                    style={`height: ${getDurationSegmentPercent(sample.routePlanningDurationMs, sample.totalDurationMs)}`}
                  ></span>
                  <span
                    class="translation-performance-chart-segment"
                    data-kind="other"
                    style={`height: ${getDurationSegmentPercent(getOtherDuration(sample), sample.totalDurationMs)}`}
                  ></span>
                </div>
              </div>

              <div class="translation-performance-chart-label">
                <strong>{formatDuration(sample.totalDurationMs)}</strong>
                <span>{formatChartTime(sample.completedAt)}</span>
              </div>
            </div>
          {/each}
        </div>
      </div>

      <div class="translation-performance-chart-caption">
        {#if value.latest}
          <span>{value.latest.providerId}</span>
          <span>{value.latest.targetLanguage}</span>
          <span>
            {i18n.t("performance.nodes", {
              count: value.latest.translatedNodes,
            })}
          </span>
          <span>{formatTime(value.latest.completedAt)}</span>
        {/if}
      </div>
    </div>
  {/if}
</section>
