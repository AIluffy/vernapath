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

      <div class="page-language-production-panel-stack">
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
    </div>
  {/if}
</div>

<style>
  .page-language-launcher-surface,
  .page-language-production-slot,
  .page-language-production-panel-stack {
    pointer-events: none;
  }

  .page-language-production-slot {
    position: fixed;
    top: 50%;
    right: max(0.75rem, env(safe-area-inset-right));
    z-index: 2147483647;
    display: flex;
    flex-direction: row-reverse;
    align-items: center;
    gap: 0.625rem;
    max-width: calc(100vw - 1.5rem);
    transform: translateY(-50%);
  }

  .page-language-production-panel-stack {
    display: grid;
    gap: 0.5rem;
    justify-items: end;
    width: min(21rem, calc(100vw - 5rem));
  }

  .page-language-production-panel-stack :global(.production-language-sheet),
  .page-language-production-panel-stack :global(.production-language-toast) {
    margin-top: 0;
  }

  @media (max-width: 420px) {
    .page-language-production-slot {
      right: max(0.5rem, env(safe-area-inset-right));
      gap: 0.5rem;
      max-width: calc(100vw - 1rem);
    }

    .page-language-production-panel-stack {
      width: min(21rem, calc(100vw - 4.5rem));
    }
  }
</style>
