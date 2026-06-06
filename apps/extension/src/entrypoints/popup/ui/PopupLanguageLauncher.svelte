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
    isInitializing?: boolean;
  }

  let { capability, entries, defaultTargetLanguage, isInitializing = false }: Props = $props();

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
  <section
    class="popup-language-list-shell"
    aria-busy={isInitializing}
    aria-label="Current page language selector"
    data-initializing={isInitializing}
  >
    <div class="popup-language-list-content" aria-hidden={isInitializing}>
      <ProductionLanguageEntry
        isBusy={productionController.isBusy || isInitializing}
        languageOptions={productionController.languageOptions}
        onLanguageSelect={productionController.handleLanguageSelect}
      />
    </div>

    {#if isInitializing}
      <div class="popup-language-loading-scrim" aria-hidden="true"></div>
    {/if}
  </section>
</div>

<style>
  .popup-language-launcher {
    display: grid;
    min-width: 0;
  }

  .popup-language-list-shell {
    position: relative;
    display: grid;
    gap: 0.5rem;
    min-width: 0;
    min-height: 4.45rem;
    overflow: hidden;
    border: 1px solid hsl(var(--border) / 0.68);
    border-radius: 8px;
    padding: 0.62rem;
    background: hsl(var(--panel-muted) / 0.46);
  }

  .popup-language-list-content {
    min-width: 0;
    transition:
      filter 140ms ease,
      opacity 140ms ease;
  }

  .popup-language-list-shell[data-initializing="true"] .popup-language-list-content {
    filter: blur(2.5px);
    opacity: 0.72;
    pointer-events: none;
    user-select: none;
  }

  .popup-language-loading-scrim {
    position: absolute;
    inset: 0;
    z-index: 1;
    border-radius: inherit;
    background:
      linear-gradient(
        105deg,
        hsl(var(--panel-muted) / 0.2) 0%,
        hsl(var(--background) / 0.42) 35%,
        hsl(var(--primary) / 0.13) 48%,
        hsl(var(--background) / 0.42) 61%,
        hsl(var(--panel-muted) / 0.2) 100%
      ),
      hsl(var(--panel-muted) / 0.28);
    background-size: 220% 100%;
    mask-image: linear-gradient(
      180deg,
      transparent 0%,
      black 16%,
      black 84%,
      transparent 100%
    );
    mask-size: 100% 100%;
    pointer-events: auto;
    backdrop-filter: blur(5px) saturate(1.04);
    animation: popup-language-scrim-flow 1.35s ease-in-out infinite;
  }

  @keyframes popup-language-scrim-flow {
    0% {
      background-position: 130% 50%;
    }

    100% {
      background-position: -30% 50%;
    }
  }
</style>
