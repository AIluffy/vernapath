<script lang="ts">
  import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
  import FloatingLauncher from "./FloatingLauncher.svelte";

  interface Props {
    capability?: SiteLanguageCapability;
    entries?: ResolvedLanguageEntry[];
    defaultTargetLanguage?: string;
    showCompactLauncher?: boolean;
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
  }: Props = $props();
</script>

<div class="page-language-launcher-surface">
  {#if showCompactLauncher}
    <div class="page-language-compact-slot">
      <FloatingLauncher {capability} {entries} {defaultTargetLanguage} />
    </div>
  {/if}
</div>

<style>
  .page-language-launcher-surface,
  .page-language-compact-slot {
    pointer-events: none;
  }
</style>
