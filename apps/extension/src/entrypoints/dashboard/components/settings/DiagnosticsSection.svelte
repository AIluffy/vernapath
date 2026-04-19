<script lang="ts">
  import SettingRow from "../SettingRow.svelte";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import ToggleSwitch from "../ToggleSwitch.svelte";
  import type { DiagnosticsSettingsModel } from "../../lib/settings-page-model";

  interface Props {
    value: DiagnosticsSettingsModel;
    providerBadgeTone: (providerId: string) => "neutral" | "accent" | "success";
    diagnosticsStatusTone: (status: "blocked" | "needs-review" | "ready") => "neutral" | "accent" | "success";
    onDebugChange: (value: boolean) => void | Promise<void>;
    onDiagnosticsEnabledChange: (value: boolean) => void | Promise<void>;
    onPerformanceTracingChange: (value: boolean) => void | Promise<void>;
    onMaxRecentLogsChange: (value: number) => void | Promise<void>;
  }

  let {
    value,
    providerBadgeTone,
    diagnosticsStatusTone,
    onDebugChange,
    onDiagnosticsEnabledChange,
    onPerformanceTracingChange,
    onMaxRecentLogsChange,
  }: Props = $props();
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Persistent Diagnostics"
    description="Keep logging and trace controls in the same editor style as the rest of settings."
  />

  <div class="settings-list">
    <SettingRow
      label="Enable debug logs"
      hint="Write verbose runtime logs for diagnostics and recovery work."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.debug} onToggle={onDebugChange} />
      </div>
    </SettingRow>

    <SettingRow
      label="Enable diagnostics"
      hint="Keep diagnostics-specific storage and surfaces enabled."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.diagnosticsEnabled} onToggle={onDiagnosticsEnabledChange} />
      </div>
    </SettingRow>

    <SettingRow
      label="Performance tracing"
      hint="Persist more runtime timing information for deeper troubleshooting."
    >
      <div class="settings-toggle-cell">
        <ToggleSwitch checked={value.performanceTracingEnabled} onToggle={onPerformanceTracingChange} />
      </div>
    </SettingRow>

    <SettingRow
      label="Max recent logs"
      hint="Controls how many recent log entries stay visible in summaries."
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
    title="Runtime Summaries"
    description="Compact operational summaries stay visible as inset panels instead of large decorative cards."
  />

  <div class="settings-summary-grid">
    <div class="settings-summary-panel">
      <p class="settings-summary-title">Provider summary</p>
      <p class="settings-summary-line">
        Provider class, setup required, blocked by policy, unsupported here, and degraded states all come from the shared diagnostics contract.
      </p>
      <div class="mt-4 space-y-3">
        {#each value.providerSummary as provider (provider.id)}
          <div class="rounded-2xl border border-border/70 bg-accent/20 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-sm font-semibold text-foreground">{provider.name}</p>
                <p class="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  provider class
                </p>
              </div>
              <StatusBadge tone={providerBadgeTone(provider.id)} label={provider.providerClass} />
            </div>
            <p class="mt-3 text-sm font-medium text-foreground">{provider.readinessSentence}</p>
            <p class="mt-2 text-sm text-muted-foreground">
              <span class="font-medium text-foreground">Next action:</span>
              <span class="ml-2">{provider.nextAction}</span>
            </p>
            <p class="mt-2 text-sm text-muted-foreground">{provider.supportingDetail}</p>
          </div>
        {/each}
      </div>
    </div>

    <div class="settings-summary-panel">
      <p class="settings-summary-title">Runtime summary</p>
      <div class="settings-summary-lines">
        <div class="settings-status-kv-row">
          <span>Latest route</span>
          <strong>{value.runtimeSummary.latestRoute}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Selected provider</span>
          <strong>{value.runtimeSummary.selectedProvider ?? "No provider selected yet"}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Failure reason</span>
          <strong>{value.runtimeSummary.failureReason ?? "No blocking failure reason recorded"}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Runtime mode</span>
          <strong>{value.runtimeSummary.runtimeMode}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Startup behavior</span>
          <strong>{value.runtimeSummary.startupMode}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Browser family</span>
          <strong>{value.runtimeSummary.browserFamily}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Current page</span>
          <strong>{value.runtimeSummary.currentPageUrl}</strong>
        </div>
        <div class="settings-status-kv-row">
          <span>Permission status</span>
          <strong>{value.runtimeSummary.permissionStatus}</strong>
        </div>
        {#if value.runtimeSummary.selectionReason}
          <p class="settings-summary-line">
            <span class="font-medium text-foreground">Selection reason:</span>
            <span class="ml-2">{value.runtimeSummary.selectionReason}</span>
          </p>
        {/if}
        {#if value.runtimeSummary.supportingDetail}
          <p class="settings-summary-line">{value.runtimeSummary.supportingDetail}</p>
        {/if}
      </div>
    </div>

    <div class="settings-summary-panel">
      <p class="settings-summary-title">Recent errors</p>
      <div class="settings-error-list">
        {#if value.recentErrors.length === 0}
          <p class="settings-summary-line">No recent warnings or errors recorded.</p>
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
      <p class="settings-summary-title">Cache stats</p>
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
      <p class="settings-summary-title">Blocking</p>
      <p class="settings-summary-line">
        Blocking release-readiness items stay separate from needs review so truthful expected blocks do not read like silent regressions.
      </p>
      <div class="mt-4 space-y-3">
        {#if value.blockingChecklistItems.length === 0}
          <p class="settings-summary-line">No blocking diagnostics are active right now.</p>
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
      <p class="settings-summary-title">Needs review</p>
      <p class="settings-summary-line">
        Degraded routing, setup required states, and expected policy blocks land here when fallback truth remains clear.
      </p>
      <div class="mt-4 space-y-3">
        {#if value.reviewChecklistItems.length === 0}
          <p class="settings-summary-line">No diagnostics are waiting for review.</p>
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
