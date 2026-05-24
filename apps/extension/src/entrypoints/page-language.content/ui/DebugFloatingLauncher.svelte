<script lang="ts">
  import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
  import FloatingLauncher from "./FloatingLauncher.svelte";

  interface Props {
    capability?: SiteLanguageCapability;
    entries?: ResolvedLanguageEntry[];
    defaultTargetLanguage?: string;
  }

  function createEmptyCapability(): SiteLanguageCapability {
    return {
      supportedLanguages: [],
      confidence: 0,
      switchMode: "unknown",
    };
  }

  let { capability = createEmptyCapability(), entries = [], defaultTargetLanguage }: Props =
    $props();
</script>

<div class="page-language-debug-surface">
  <FloatingLauncher {capability} {entries} {defaultTargetLanguage} />
</div>

<style>
  .page-language-debug-surface {
    pointer-events: none;
  }
</style>
