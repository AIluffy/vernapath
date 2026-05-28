<script lang="ts">
  interface ModeItem {
    id: string;
    label: string;
    description: string;
  }

  interface Props {
    modes: readonly ModeItem[];
    activeMode: string;
    onSelect: (mode: string) => void;
  }

  let { modes, activeMode, onSelect }: Props = $props();
</script>

<div class="settings-mode-bar" aria-label="Settings mode">
  <div class="settings-mode-segmented">
    {#each modes as mode (mode.id)}
      <button
        class="settings-mode-button"
        data-active={activeMode === mode.id}
        type="button"
        title={mode.description}
        onclick={() => onSelect(mode.id)}
      >
        {mode.label}
      </button>
    {/each}
  </div>
</div>
