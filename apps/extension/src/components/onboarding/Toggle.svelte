<script lang="ts">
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

<button
  class={`relative inline-flex h-7 w-12 shrink-0 rounded-full transition duration-200 ${checked ? "bg-[#4F46E5]" : "bg-slate-300"} ${disabled ? "cursor-not-allowed opacity-60" : "hover:shadow-sm"}`}
  type="button"
  role="switch"
  aria-checked={checked}
  aria-label={ariaLabel}
  onclick={handleToggle}
>
  <span
    class={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition duration-200 ${checked ? "left-6" : "left-1"}`}
  ></span>
</button>
