<script lang="ts">
  import { onMount } from "svelte";
  import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
  import LanguageActionSheet from "./LanguageActionSheet.svelte";
  import LanguageProgressToast from "./LanguageProgressToast.svelte";
  import ProductionLanguageEntry from "./ProductionLanguageEntry.svelte";
  import {
    createProductionLanguageController,
    type ProductionLanguageController,
  } from "./production-language-controller.svelte";

  interface Props {
    capability?: SiteLanguageCapability;
    entries?: ResolvedLanguageEntry[];
    defaultTargetLanguage?: string;
    showProductionLauncher?: boolean;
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
    showProductionLauncher = true,
  }: Props = $props();

  const productionController: ProductionLanguageController = createProductionLanguageController(
    () => ({
      capability,
      entries,
      defaultTargetLanguage,
    }),
  );

  onMount(productionController.mount);
</script>

<div class="page-language-launcher-surface">
  {#if showProductionLauncher}
    <div class="page-language-production-slot">
      <ProductionLanguageEntry
        entryLabel={productionController.entryLabel}
        isOpen={productionController.isSheetOpen}
        model={productionController.model}
        onToggle={productionController.handleEntryToggle}
      />

      <LanguageActionSheet
        isBusy={productionController.isBusy}
        isOpen={productionController.isSheetOpen}
        model={productionController.model}
        onClose={productionController.handleSheetClose}
        onPrimaryAction={productionController.handlePrimaryAction}
        onSecondaryAction={productionController.handleSecondaryAction}
      />

      <LanguageProgressToast toastModel={productionController.toastModel} />
    </div>
  {/if}
</div>

<style>
  .page-language-launcher-surface,
  .page-language-production-slot {
    pointer-events: none;
  }

  .page-language-production-slot {
    position: fixed;
    top: 0.75rem;
    right: 0.75rem;
    z-index: 2147483647;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }
</style>
