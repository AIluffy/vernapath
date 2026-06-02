<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { DiagnosticsSettingsModel } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    value: DiagnosticsSettingsModel;
    i18n?: DashboardTranslator;
    onDebugChange: (value: boolean) => void | Promise<void>;
    onDiagnosticsEnabledChange: (value: boolean) => void | Promise<void>;
    onPerformanceTracingChange: (value: boolean) => void | Promise<void>;
    onMaxRecentLogsChange: (value: number) => void | Promise<void>;
  }

  let {
    value,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onDebugChange,
    onDiagnosticsEnabledChange,
    onPerformanceTracingChange,
    onMaxRecentLogsChange,
  }: Props = $props();

  function getToggleAriaLabel(checked: boolean): string {
    return i18n.t(checked ? "settings.toggle.disable" : "settings.toggle.enable");
  }
</script>

<div class="diagnostics-settings-section">
  <div class="settings-list settings-list--compact">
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
