<script lang="ts">
  import CircleAlert from "@lucide/svelte/icons/circle-alert";
  import CircleCheck from "@lucide/svelte/icons/circle-check";
  import Info from "@lucide/svelte/icons/info";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import X from "@lucide/svelte/icons/x";
  import type { AlertAction, AlertVariant } from "../lib/error-display";

  interface Props {
    variant?: AlertVariant;
    title: string;
    description: string;
    actions?: AlertAction[];
    dismissible?: boolean;
    dismissLabel?: string;
    onDismiss?: () => void;
  }

  let {
    variant = "info",
    title,
    description,
    actions = [],
    dismissible = false,
    dismissLabel = "Dismiss",
    onDismiss,
  }: Props = $props();
</script>

<div class="error-banner" data-variant={variant} role={variant === "error" ? "alert" : "status"}>
  <div class="error-banner-icon" aria-hidden="true">
    {#if variant === "success"}
      <CircleCheck />
    {:else if variant === "warning"}
      <TriangleAlert />
    {:else if variant === "error"}
      <CircleAlert />
    {:else}
      <Info />
    {/if}
  </div>

  <div class="error-banner-copy">
    <strong>{title}</strong>
    <p>{description}</p>

    {#if actions.length > 0}
      <div class="error-banner-actions">
        {#each actions as action (action.label)}
          {#if action.href}
            <a class="error-banner-action" href={action.href}>{action.label}</a>
          {:else}
            <button
              class="error-banner-action"
              type="button"
              disabled={action.disabled}
              onclick={() => action.onClick?.()}
            >
              {action.label}
            </button>
          {/if}
        {/each}
      </div>
    {/if}
  </div>

  {#if dismissible}
    <button class="error-banner-dismiss" type="button" onclick={onDismiss}>
      <X />
      <span class="sr-only">{dismissLabel}</span>
    </button>
  {/if}
</div>
