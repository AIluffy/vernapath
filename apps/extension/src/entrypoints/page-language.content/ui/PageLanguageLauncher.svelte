<script lang="ts">
  import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
  import DebugPanelLauncher from "./DebugPanelLauncher.svelte";
  import FloatingLauncher from "./FloatingLauncher.svelte";

  interface Props {
    capability?: SiteLanguageCapability;
    entries?: ResolvedLanguageEntry[];
    defaultTargetLanguage?: string;
    showCompactLauncher?: boolean;
    showDebugLauncher?: boolean;
    debugLauncherPlacement?: "fixed-resident" | "hidden";
  }

  function createEmptyCapability(): SiteLanguageCapability {
    return {
      supportedLanguages: [],
      confidence: 0,
      switchMode: "unknown",
    };
  }

  let {
    capability = createEmptyCapability(),
    entries = [],
    defaultTargetLanguage,
    showCompactLauncher = true,
    showDebugLauncher = true,
    debugLauncherPlacement = "fixed-resident",
  }: Props = $props();
</script>

<div class="page-language-launcher-surface">
  {#if showCompactLauncher}
    <div class="page-language-compact-slot">
      <FloatingLauncher {capability} {entries} {defaultTargetLanguage} />
    </div>
  {/if}

  {#if showDebugLauncher}
    <div
      class="page-language-debug-slot"
      data-placement={debugLauncherPlacement}
    >
      <DebugPanelLauncher />
    </div>
  {/if}
</div>

<style>
  .page-language-launcher-surface,
  .page-language-compact-slot {
    pointer-events: none;
  }

  .page-language-debug-slot {
    position: fixed;
    right: max(16px, env(safe-area-inset-right));
    bottom: max(16px, env(safe-area-inset-bottom));
    z-index: 2147483647;
    display: flex;
    width: min(23.5rem, calc(100vw - 2rem));
    max-width: calc(100vw - 2rem);
    justify-content: flex-end;
    pointer-events: none;
  }

  .page-language-debug-slot[data-placement="hidden"] {
    display: none;
  }
</style>
