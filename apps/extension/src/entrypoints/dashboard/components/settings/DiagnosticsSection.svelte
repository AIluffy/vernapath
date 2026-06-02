<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { DiagnosticsSettingsModel } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    value: DiagnosticsSettingsModel;
    i18n?: DashboardTranslator;
    providerBadgeTone: (providerId: string) => "neutral" | "accent" | "success";
    diagnosticsStatusTone: (status: "blocked" | "needs-review" | "ready") => "neutral" | "accent" | "success";
    onDebugChange: (value: boolean) => void | Promise<void>;
    onDiagnosticsEnabledChange: (value: boolean) => void | Promise<void>;
    onPerformanceTracingChange: (value: boolean) => void | Promise<void>;
    onMaxRecentLogsChange: (value: number) => void | Promise<void>;
  }

  let {
    value,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    providerBadgeTone,
    diagnosticsStatusTone,
    onDebugChange,
    onDiagnosticsEnabledChange,
    onPerformanceTracingChange,
    onMaxRecentLogsChange,
  }: Props = $props();

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title={i18n.t("settings.diagnostics.persistent.title")}
    description={i18n.t("settings.diagnostics.persistent.description")}
  />

  <div class="settings-list">
    <SettingRow
      label={i18n.t("settings.diagnostics.debug.title")}
      hint={i18n.t("settings.diagnostics.debug.description")}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.debug}
          ariaLabel={getToggleAriaLabel(value.debug)}
          onToggle={onDebugChange}
        />
      </div>
    </SettingRow>

    <SettingRow
      label={i18n.t("settings.diagnostics.enabled.title")}
      hint={i18n.t("settings.diagnostics.enabled.description")}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.diagnosticsEnabled}
          ariaLabel={getToggleAriaLabel(value.diagnosticsEnabled)}
          onToggle={onDiagnosticsEnabledChange}
        />
      </div>
    </SettingRow>

    <SettingRow
      label={i18n.t("settings.diagnostics.tracing.title")}
      hint={i18n.t("settings.diagnostics.tracing.description")}
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch
          checked={value.performanceTracingEnabled}
          ariaLabel={getToggleAriaLabel(value.performanceTracingEnabled)}
          onToggle={onPerformanceTracingChange}
        />
      </div>
    </SettingRow>

    <SettingRow
      label={i18n.t("settings.diagnostics.maxLogs.title")}
      hint={i18n.t("settings.diagnostics.maxLogs.description")}
    >
      <input
        class="settings-input"
        type="number"
        min="5"
        step="1"
        value={value.maxRecentLogs}
        onchange={(event) => onMaxRecentLogsChange(Number((event.currentTarget as HTMLInputElement).value))}
      />
    </SettingRow>
  </div>
</div>

<div class="settings-group">
  <SettingsSectionHeader
    title={i18n.t("settings.diagnostics.runtime.title")}
    description={i18n.t("settings.diagnostics.runtime.description")}
  />

  <div class="settings-summary-grid">
    <div class="settings-summary-panel">
      <p class="settings-summary-title">{i18n.t("settings.diagnostics.providerSummary")}</p>
      <p class="settings-summary-line">
        {i18n.t("settings.diagnostics.providerSummary.copy")}
      </p>
      <div class="mt-4 space-y-3">
        {#each value.providerSummary as provider (provider.id)}
          <div class="rounded-2xl border border-border/70 bg-accent/20 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-sm font-semibold text-foreground">{provider.name}</p>
                <p class="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  {i18n.t("settings.diagnostics.providerClass")}
                </p>
              </div>
              <StatusBadge tone={providerBadgeTone(provider.id)} label={provider.providerClass} />
            </div>
            <p class="mt-3 text-sm font-medium text-foreground">{provider.readinessSentence}</p>
            <p class="mt-2 text-sm text-muted-foreground">
              <span class="font-medium text-foreground">{i18n.t("settings.diagnostics.nextAction")}</span>
              <span class="ml-2">{provider.nextAction}</span>
            </p>
            <p class="mt-2 text-sm text-muted-foreground">{provider.supportingDetail}</p>
          </div>
        {/each}
      </div>
    </div>

    <div class="settings-summary-panel">
      <p class="settings-summary-title">{i18n.t("settings.diagnostics.runtimeSummary")}</p>
      <div class="settings-summary-lines">
        <div class="settings-status-kv-row">
          <span>{i18n.t("settings.diagnostics.latestRoute")}</span>
          <strong>{value.runtimeSummary.latestRoute}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>{i18n.t("settings.diagnostics.selectedProvider")}</span>
          <strong>{value.runtimeSummary.selectedProvider ?? i18n.t("settings.diagnostics.noProvider")}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>{i18n.t("settings.diagnostics.failureReason")}</span>
          <strong>{value.runtimeSummary.failureReason ?? i18n.t("settings.diagnostics.noFailure")}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>{i18n.t("settings.diagnostics.runtimeMode")}</span>
          <strong>{value.runtimeSummary.runtimeMode}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>{i18n.t("settings.diagnostics.startupBehavior")}</span>
          <strong>{value.runtimeSummary.startupMode}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>{i18n.t("settings.diagnostics.browserFamily")}</span>
          <strong>{value.runtimeSummary.browserFamily}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>{i18n.t("settings.diagnostics.currentPage")}</span>
          <strong>{value.runtimeSummary.currentPageUrl}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>{i18n.t("settings.diagnostics.permissionStatus")}</span>
          <strong>{value.runtimeSummary.permissionStatus}</strong>
        </div>
        {#if value.runtimeSummary.selectionReason}
          <p class="settings-summary-line">
            <span class="font-medium text-foreground">{i18n.t("settings.diagnostics.selectionReason")}</span>
            <span class="ml-2">{value.runtimeSummary.selectionReason}</span>
          </p>
        {/if}
        {#if value.runtimeSummary.supportingDetail}
          <p class="settings-summary-line">{value.runtimeSummary.supportingDetail}</p>
        {/if}
      </div>
    </div>

    <div class="settings-summary-panel">
      <p class="settings-summary-title">{i18n.t("settings.diagnostics.recentErrors")}</p>
      <div class="settings-error-list">
        {#if value.recentErrors.length === 0}
          <p class="settings-summary-line">{i18n.t("settings.diagnostics.noRecentErrors")}</p>
        {:else}
          {#each value.recentErrors as event (event.id)}
            <div class="settings-error-item">
              <p class="settings-summary-title">
                {event.level} · {event.scope}
              </p>
              <p class="mt-2 text-sm font-medium text-foreground">{event.message}</p>
              <p class="mt-2 text-xs text-muted-foreground">{event.createdAt}</p>
            </div>
          {/each}
        {/if}
      </div>
    </div>

    <div class="settings-summary-panel">
      <p class="settings-summary-title">{i18n.t("settings.diagnostics.cacheStats")}</p>
      <div class="settings-summary-lines">
        {#each value.cacheStats as stat (stat.key)}
          <div class="settings-status-kv-row">
            <span>{stat.key}</span>
            <strong>{stat.value}</strong>
          </div>
        {/each}
      </div>
    </div>

    <div class="settings-summary-panel">
      <p class="settings-summary-title">{i18n.t("settings.diagnostics.blocking")}</p>
      <p class="settings-summary-line">
        {i18n.t("settings.diagnostics.blocking.copy")}
      </p>
      <div class="mt-4 space-y-3">
        {#if value.blockingChecklistItems.length === 0}
          <p class="settings-summary-line">{i18n.t("settings.diagnostics.noBlocking")}</p>
        {:else}
          {#each value.blockingChecklistItems as item (item.id)}
            <div class="rounded-2xl border border-border/70 bg-accent/20 p-4">
              <div class="flex items-center justify-between gap-3">
                <p class="text-sm font-semibold text-foreground">{item.title}</p>
                <StatusBadge tone={diagnosticsStatusTone(item.status)} label={item.severity} />
              </div>
              <p class="mt-2 text-sm text-muted-foreground">{item.description}</p>
              <p class="mt-2 text-sm font-medium text-foreground">{item.detail}</p>
            </div>
          {/each}
        {/if}
      </div>
    </div>

    <div class="settings-summary-panel">
      <p class="settings-summary-title">{i18n.t("settings.diagnostics.needsReview")}</p>
      <p class="settings-summary-line">
        {i18n.t("settings.diagnostics.needsReview.copy")}
      </p>
      <div class="mt-4 space-y-3">
        {#if value.reviewChecklistItems.length === 0}
          <p class="settings-summary-line">{i18n.t("settings.diagnostics.noReview")}</p>
        {:else}
          {#each value.reviewChecklistItems as item (item.id)}
            <div class="rounded-2xl border border-border/70 bg-accent/20 p-4">
              <div class="flex items-center justify-between gap-3">
                <p class="text-sm font-semibold text-foreground">{item.title}</p>
                <StatusBadge tone={diagnosticsStatusTone(item.status)} label={item.status} />
              </div>
              <p class="mt-2 text-sm text-muted-foreground">{item.description}</p>
              <p class="mt-2 text-sm font-medium text-foreground">{item.detail}</p>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  </div>
</div>
