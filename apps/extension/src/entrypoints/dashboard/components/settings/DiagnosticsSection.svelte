<script lang="ts">
  import CircleAlert from "@lucide/svelte/icons/circle-alert";
  import CircleCheck from "@lucide/svelte/icons/circle-check";
  import CircleHelp from "@lucide/svelte/icons/circle-help";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import SettingRow from "../SettingRow.svelte";
  import SettingSection from "../SettingSection.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type {
    DiagnosticsCheckItemModel,
    DiagnosticsHealthState,
    DiagnosticsSettingsModel,
  } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    value: DiagnosticsSettingsModel;
    i18n?: DashboardTranslator;
    onRefresh?: () => void | Promise<void>;
    onDebugChange: (value: boolean) => void | Promise<void>;
    onDiagnosticsEnabledChange: (value: boolean) => void | Promise<void>;
    onPerformanceTracingChange: (value: boolean) => void | Promise<void>;
    onMaxRecentLogsChange: (value: number) => void | Promise<void>;
  }

  let {
    value,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onRefresh,
    onDebugChange,
    onDiagnosticsEnabledChange,
    onPerformanceTracingChange,
    onMaxRecentLogsChange,
  }: Props = $props();

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }

  function getHealthTone(state: DiagnosticsHealthState) {
    if (state === "issue") {
      return "danger";
    }

    if (state === "checking") {
      return "accent";
    }

    return "success";
  }

  function getCheckIcon(check: DiagnosticsCheckItemModel) {
    if (check.statusTone === "success") {
      return CircleCheck;
    }

    if (check.statusTone === "danger" || check.statusTone === "warning") {
      return CircleAlert;
    }

    return CircleHelp;
  }
</script>

<SettingSection
  title={i18n.t("settings.diagnostics.health.title")}
  description={i18n.t("settings.diagnostics.health.description")}
>
  <div class="diagnostics-health-summary">
    <div class="diagnostics-health-copy">
      <StatusBadge label={value.health.statusLabel} tone={getHealthTone(value.health.state)} />
      <strong>{value.health.issueLabel}</strong>
    </div>

    {#if onRefresh}
      <button
        class="settings-action-button settings-action-button--primary diagnostics-refresh-button"
        type="button"
        onclick={onRefresh}
      >
        <RefreshCw aria-hidden="true" />
        <span>{i18n.t("settings.diagnostics.action.refresh")}</span>
      </button>
    {/if}
  </div>
</SettingSection>

<SettingSection
  title={i18n.t("settings.diagnostics.checks.title")}
  description={i18n.t("settings.diagnostics.checks.description")}
>
  {#each value.health.checks as check (check.id)}
    {@const Icon = getCheckIcon(check)}
    <SettingRow title={check.title} description={check.description}>
      <div class="diagnostics-check-control">
        <Icon aria-hidden="true" />
        <StatusBadge label={check.statusLabel} tone={check.statusTone} />
      </div>

      {#if check.detail}
        <details class="diagnostics-detail">
          <summary>{check.actionLabel ?? i18n.t("settings.diagnostics.action.viewDetails")}</summary>
          <p>{check.detail}</p>
        </details>
      {/if}
    </SettingRow>
  {/each}
</SettingSection>

<SettingSection
  title={i18n.t("settings.diagnostics.issues.title")}
  description={i18n.t("settings.diagnostics.issues.description")}
>
  {#if value.health.issues.length === 0}
    <div class="diagnostics-empty-state">
      <CircleCheck aria-hidden="true" />
      <p>{i18n.t("settings.diagnostics.issues.empty")}</p>
    </div>
  {:else}
    {#each value.health.issues as issue (issue.id)}
      <SettingRow title={issue.title} description={issue.description}>
        <div class="diagnostics-issue-control">
          <StatusBadge label={issue.statusLabel} tone={issue.statusTone} />
          {#if issue.detail}
            <details class="diagnostics-detail">
              <summary>{issue.primaryActionLabel ?? i18n.t("settings.diagnostics.action.viewDetails")}</summary>
              <p>{issue.detail}</p>
            </details>
          {/if}
        </div>
      </SettingRow>
    {/each}
  {/if}
</SettingSection>

<SettingSection
  title={i18n.t("settings.diagnostics.logs.title")}
  description={i18n.t("settings.diagnostics.logs.description")}
>
  {#if value.health.recentLogs.length === 0}
    <div class="diagnostics-empty-state">
      <CircleCheck aria-hidden="true" />
      <p>{i18n.t("settings.diagnostics.logs.empty")}</p>
    </div>
  {:else}
    {#each value.health.recentLogs as log (log.id)}
      <SettingRow title={log.title} description={log.description}>
        <div class="diagnostics-issue-control">
          <span class="diagnostics-log-time">{log.createdAt}</span>
          {#if log.detail}
            <details class="diagnostics-detail">
              <summary>{i18n.t("settings.diagnostics.action.viewDetails")}</summary>
              <p>{log.detail}</p>
            </details>
          {/if}
        </div>
      </SettingRow>
    {/each}
  {/if}
</SettingSection>

<SettingSection
  title={i18n.t("settings.diagnostics.developer.title")}
  description={i18n.t("settings.diagnostics.developer.description")}
  collapsible
  defaultCollapsed
>
  <SettingRow
    title={i18n.t("settings.diagnostics.debug.title")}
    description={i18n.t("settings.diagnostics.debug.description")}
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
    title={i18n.t("settings.diagnostics.enabled.title")}
    description={i18n.t("settings.diagnostics.enabled.description")}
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
    title={i18n.t("settings.diagnostics.tracing.title")}
    description={i18n.t("settings.diagnostics.tracing.description")}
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
    title={i18n.t("settings.diagnostics.maxLogs.title")}
    description={i18n.t("settings.diagnostics.maxLogs.description")}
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
</SettingSection>
