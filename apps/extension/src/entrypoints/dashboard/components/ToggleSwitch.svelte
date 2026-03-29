<script lang="ts">
  import { Switch } from "~/components/ui/switch/index.js";

  interface Props {
    checked: boolean;
    disabled?: boolean;
    onToggle: (next: boolean) => void;
  }

  let { checked, disabled = false, onToggle }: Props = $props();
</script>

<Switch
  {checked}
  {disabled}
  aria-label={checked ? "Disable setting" : "Enable setting"}
  onclick={() => onToggle(!checked)}
/>
