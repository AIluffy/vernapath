<script lang="ts">
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import StatusBadge from "../StatusBadge.svelte";
  import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";
  import { providerBadgeTone, providerAvailability, providerRole } from "./experimental-section-helpers";

  interface Props {
    value: ProvidersExperimentalModel;
    onNativeFirstToggle?: (value: boolean) => void | Promise<void>;
    onOpenCurrentPageLauncherHint?: () => void | Promise<void>;
    onApplyLitePreset?: () => void | Promise<void>;
  }

  let {
    value,
    onNativeFirstToggle,
    onOpenCurrentPageLauncherHint,
    onApplyLitePreset,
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

          <StatusBadge label={provider.state.replace(/-/g, " ")} tone={providerBadgeTone(provider)} />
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

        <p class="settings-status-detail">{provider.detail}</p>

        <div class="settings-status-actions">
          {#if provider.id === "native-site-switch"}
            <button
              class="settings-action-button"
              type="button"
              onclick={() => onNativeFirstToggle?.(!value.nativeFirst)}
            >
              {value.nativeFirst ? "Disable Native First" : "Enable Native First"}
            </button>
            <button
              class="settings-action-button"
              type="button"
              onclick={() => onOpenCurrentPageLauncherHint?.()}
            >
              Open launcher hint
            </button>
          {:else if provider.id === "browser-built-in-translation"}
            <button class="settings-action-button" type="button" onclick={() => onApplyLitePreset?.()}>
              Apply Lite preset
            </button>
          {/if}
        </div>
      </article>
    {/each}
  </div>
</div>
