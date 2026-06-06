<script lang="ts">
  import { onMount, untrack } from "svelte";
  import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
  import ProductionLanguageEntry from "./ProductionLanguageEntry.svelte";
  import {
    createProductionLanguageController,
    type ProductionLanguageController,
  } from "./production-language-controller.svelte";

  interface Props {
    capability: SiteLanguageCapability;
    entries: ResolvedLanguageEntry[];
    defaultTargetLanguage?: string;
  }

  let { capability, entries, defaultTargetLanguage }: Props = $props();

  const productionController: ProductionLanguageController = createProductionLanguageController(
    () => ({
      capability,
      entries,
      defaultTargetLanguage,
    }),
  );

  onMount(productionController.mount);

  $effect(() => {
    const nextInput = {
      capability,
      entries,
      defaultTargetLanguage,
    };
    untrack(() => productionController.syncInput(nextInput));
  });

</script>

<div class="popup-language-launcher">
  <section class="popup-language-list-shell" aria-label="Current page language selector">
    <ProductionLanguageEntry
      isBusy={productionController.isBusy}
      languageOptions={productionController.languageOptions}
      onLanguageSelect={productionController.handleLanguageSelect}
    />
  </section>
</div>

<style>
  .popup-language-launcher {
    display: grid;
    min-width: 0;
  }

  .popup-language-list-shell {
    display: grid;
    gap: 0.5rem;
    min-width: 0;
    border: 1px solid hsl(var(--border) / 0.68);
    border-radius: 8px;
    padding: 0.62rem;
    background: hsl(var(--panel-muted) / 0.46);
  }
</style>
