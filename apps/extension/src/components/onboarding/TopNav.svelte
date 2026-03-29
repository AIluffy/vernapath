<script lang="ts">
  import { Button } from "~/components/ui/button/index.js";
  import IconGlyph from "./IconGlyph.svelte";
  import SecondaryButton from "./SecondaryButton.svelte";

  interface Props {
    appName: string;
    onHelp?: () => void;
    onSkip?: () => void;
  }

  let { appName, onHelp, onSkip }: Props = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-4">
  <div class="flex items-center gap-3">
    <div class="flex h-11 w-11 items-center justify-center rounded-xl border bg-background shadow-sm">
      <IconGlyph name="logo" className="h-5 w-5 text-primary" />
    </div>
    <div>
      <div class="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        Calm Tech Setup
      </div>
      <div class="text-sm font-semibold text-foreground">{appName}</div>
    </div>
  </div>

  <div class="flex items-center gap-2">
    <SecondaryButton onclick={onHelp}>
      Help
    </SecondaryButton>
    <Button
      variant="ghost"
      size="sm"
      type="button"
      onclick={onSkip}
    >
      Skip
    </Button>
  </div>
</div>
