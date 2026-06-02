<script lang="ts">
  import { Switch } from "~/components/ui/switch/index.js";

  interface Props {
    checked: boolean;
    disabled?: boolean;
    ariaLabel?: string;
    onToggle: (next: boolean) => void;
  }

  let { checked, disabled = false, ariaLabel, onToggle }: Props = $props();
</script>

<Switch
  {checked}
  {disabled}
  aria-label={ariaLabel}
  onclick={() => onToggle(!checked)}
/>
