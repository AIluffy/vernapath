<script lang="ts">
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";
  import { providerAvailability, providerRole } from "./experimental-section-helpers";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import { getProviderStatusLabel, getProviderStatusTone } from "../../lib/status-display";

  interface Props {
    value: ProvidersExperimentalModel;
    onNativeFirstToggle?: (value: boolean) => void | Promise<void>;
    onOpenCurrentPageLauncherHint?: () => void | Promise<void>;
    i18n?: DashboardTranslator;
  }

  let {
    value,
    onNativeFirstToggle,
    onOpenCurrentPageLauncherHint,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
  }: Props = $props();
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="Route Status"
    description="Keep native and browser capability cards visible while provider setup stays centralized below."
  />

  <div class="settings-status-grid">
    {#each value.systemProviders as provider (provider.id)}
      <article class="settings-status-panel">
        <div class="settings-status-header">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <p class="settings-status-title">{provider.name}</p>
              <span class="settings-status-role">{providerRole(value, provider.id)}</span>
            </div>
            <p class="settings-status-copy">{provider.description}</p>
          </div>

          <StatusBadge
            label={getProviderStatusLabel(provider.state, i18n)}
            tone={getProviderStatusTone(provider.state)}
          />
        </div>

        <div class="settings-status-kv">
          <div class="settings-status-kv-row">
            <span>Availability</span>
            <strong>{providerAvailability(provider)}</strong>
          </div>
          <div class="settings-status-kv-row">
            <span>Action</span>
            <strong>{provider.actionLabel}</strong>
          </div>
        </div>

        <div class="settings-status-actions">
          {#if provider.id === "native-site-switch"}
            <button
              class="settings-action-button settings-action-button--secondary"
              type="button"
              onclick={() => onNativeFirstToggle?.(!value.nativeFirst)}
            >
              {value.nativeFirst ? "Turn off site language first" : "Use site language first"}
            </button>
            <button
              class="settings-action-button settings-action-button--ghost"
              type="button"
              onclick={() => onOpenCurrentPageLauncherHint?.()}
            >
              Open launcher hint
            </button>
          {/if}
        </div>
      </article>
    {/each}
  </div>
</div>
