<script lang="ts">
  import CheckCircle from "@lucide/svelte/icons/check-circle";
  import Plus from "@lucide/svelte/icons/plus";
  import Settings from "@lucide/svelte/icons/settings";
  import type { StatusTone } from "../../lib/status-display";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import StatusBadge from "../StatusBadge.svelte";

  interface Props {
    providerId: string;
    name: string;
    description: string;
    typeLabel: string;
    statusLabel: string;
    statusTone: StatusTone;
    category?: "local" | "cloud";
    selected?: boolean;
    issueLabel?: string;
    primaryActionLabel?: string;
    primaryActionDisabled?: boolean;
    secondaryActionLabel?: string;
    i18n?: DashboardTranslator;
    onPrimaryAction?: (providerId: string, event: MouseEvent) => void | Promise<void>;
    primaryActionBusy?: boolean;
    primaryActionLoadingLabel?: string;
    onSecondaryAction?: (providerId: string, event: MouseEvent) => void | Promise<void>;
  }

  let {
    providerId,
    name,
    description,
    typeLabel,
    statusLabel,
    statusTone,
    selected = false,
    issueLabel = "",
    primaryActionLabel = "",
    primaryActionDisabled = false,
    primaryActionBusy = false,
    primaryActionLoadingLabel = "",
    secondaryActionLabel = "",
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onPrimaryAction,
    onSecondaryAction,
  }: Props = $props();

  const primaryActionIsConfigure = $derived(
    primaryActionLabel === i18n.t("settings.provider.manage"),
  );

  function handlePrimaryAction(event: MouseEvent) {
    event.stopPropagation();
    return onPrimaryAction?.(providerId, event);
  }

  function handleSecondaryAction(event: MouseEvent) {
    event.stopPropagation();
    return onSecondaryAction?.(providerId, event);
  }
</script>

<article class="provider-engine-card" data-active={selected}>
  <div class="provider-engine-card-main">
    <div class="provider-engine-card-title-row">
      <h3>{name}</h3>
      {#if selected}
        <span class="provider-engine-current-mark">
          <CheckCircle />
          {i18n.t("settings.provider.current")}
        </span>
      {/if}
      <StatusBadge label={statusLabel} tone={statusTone} />
    </div>
    <p class="provider-engine-type">{typeLabel}</p>
    <p class="provider-engine-description">{description}</p>
    {#if issueLabel}
      <p class="provider-engine-issue">{issueLabel}</p>
    {/if}
  </div>

  <div class="provider-engine-card-side">
    <div class="provider-engine-actions">
      {#if primaryActionLabel && onPrimaryAction}
        <button
          class={`settings-action-button provider-engine-primary ${
            primaryActionIsConfigure
              ? "settings-action-button--secondary"
              : "settings-action-button--primary"
          }`}
          type="button"
          disabled={primaryActionDisabled || primaryActionBusy}
          onclick={handlePrimaryAction}
        >
          {#if primaryActionIsConfigure}
            <Settings />
          {:else}
            <Plus />
          {/if}
          {primaryActionBusy && primaryActionLoadingLabel
            ? primaryActionLoadingLabel
            : primaryActionLabel}
        </button>
      {/if}
      {#if secondaryActionLabel && onSecondaryAction}
        <button
          class="settings-action-button settings-action-button--secondary provider-engine-manage"
          type="button"
          onclick={handleSecondaryAction}
        >
          <Settings />
          {secondaryActionLabel}
        </button>
      {/if}
    </div>
  </div>
</article>
