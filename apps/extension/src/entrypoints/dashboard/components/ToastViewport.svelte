<script lang="ts">
  import CircleAlert from "@lucide/svelte/icons/circle-alert";
  import CircleCheck from "@lucide/svelte/icons/circle-check";
  import Info from "@lucide/svelte/icons/info";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import X from "@lucide/svelte/icons/x";
  import type { ToastMessage } from "../lib/toast";

  interface Props {
    messages: ToastMessage[];
    label: string;
    dismissLabel: string;
    onDismiss: (id: string) => void;
  }

  let { messages, label, dismissLabel, onDismiss }: Props = $props();
</script>

{#if messages.length > 0}
  <section class="toast-viewport" aria-live="polite" aria-label={label}>
    {#each messages as message (message.id)}
      <article class="toast-message" data-variant={message.variant} role="status">
        <div class="toast-message-icon" aria-hidden="true">
          {#if message.variant === "success"}
            <CircleCheck />
          {:else if message.variant === "warning"}
            <TriangleAlert />
          {:else if message.variant === "error"}
            <CircleAlert />
          {:else}
            <Info />
          {/if}
        </div>

        <div class="toast-message-copy">
          <strong>{message.title}</strong>
          <p>{message.description}</p>
        </div>

        <button class="toast-message-dismiss" type="button" onclick={() => onDismiss(message.id)}>
          <X />
          <span class="sr-only">{dismissLabel}</span>
        </button>
      </article>
    {/each}
  </section>
{/if}
