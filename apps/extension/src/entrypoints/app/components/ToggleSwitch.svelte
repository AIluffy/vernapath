<script lang="ts">
  interface Props {
    checked: boolean;
    disabled?: boolean;
    onToggle: (next: boolean) => void;
  }

  let { checked, disabled = false, onToggle }: Props = $props();
</script>

<button
  class={`toggle-button ${checked ? "toggle-button-on" : "toggle-button-off"}`}
  type="button"
  aria-pressed={checked}
  aria-label={checked ? "Disable setting" : "Enable setting"}
  disabled={disabled}
  onclick={() => onToggle(!checked)}
>
  <span class={`toggle-thumb ${checked ? "toggle-thumb-on" : "toggle-thumb-off"}`}></span>
</button>
