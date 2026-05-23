<script lang="ts">
  import { Switch } from "~/components/ui/switch/index.js";

  interface Props {
    nativeFirstEnabled: boolean;
    disabled: boolean;
    onToggle: (nextValue: boolean) => void | Promise<void>;
  }

  let { nativeFirstEnabled, disabled, onToggle }: Props = $props();
</script>

<section class="launcher-control" aria-label="Native switch preference">
  <div class="launcher-setting-row">
    <div class="launcher-section-head">
      <p class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        Native switch
      </p>
      <p class="text-[12px] leading-5 text-muted-foreground">
        Try the site's own language switch before using fallback translation.
      </p>
    </div>

    <Switch
      checked={nativeFirstEnabled}
      {disabled}
      aria-label={nativeFirstEnabled ? "Disable native switch" : "Enable native switch"}
      onclick={() => void onToggle(!nativeFirstEnabled)}
    />
  </div>
</section>

<style>
  .launcher-control {
    display: grid;
    gap: 0.65rem;
    padding: 0.9rem;
    border: 1px solid hsl(var(--border) / 0.8);
    border-radius: 0.95rem;
    background: hsl(var(--background) / 0.84);
  }

  .launcher-section-head {
    display: grid;
    gap: 0.2rem;
  }

  .launcher-setting-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.85rem;
  }
</style>
