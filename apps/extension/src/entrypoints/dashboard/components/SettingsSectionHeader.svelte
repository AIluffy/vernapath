<script lang="ts">
  interface Props {
    title: string;
    description?: string;
  }

  let { title, description }: Props = $props();
</script>

<div class="settings-section-header">
  <h3 class="settings-section-title">{title}</h3>
  {#if description}
    <p class="settings-section-description">{description}</p>
  {/if}
</div>
