<script lang="ts">
  import { Switch } from "~/components/ui/switch/index.js";

  interface Props {
    checked: boolean;
    ariaLabel: string;
    disabled?: boolean;
    onToggle?: (checked: boolean) => void;
  }

  let { checked, ariaLabel, disabled = false, onToggle }: Props = $props();

  function handleToggle() {
    if (disabled) {
      return;
    }

    onToggle?.(!checked);
  }
</script>

<Switch
  {checked}
  aria-label={ariaLabel}
  {disabled}
  onclick={handleToggle}
/>
