<script lang="ts">
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import { Button } from "~/components/ui/button/index.js";
  import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";
  import { COMMON_LANGUAGE_OPTIONS } from "~/lib/domains/language/common-language-options";
  import type { FloatingLauncherController } from "./floating-launcher-controller.svelte";
  import FloatingLauncherStats from "./FloatingLauncherStats.svelte";
  import NativeSwitchControl from "./NativeSwitchControl.svelte";
  import PanelLanguageSelector from "./PanelLanguageSelector.svelte";
  import ProviderConfigPanel from "./ProviderConfigPanel.svelte";
  import LauncherStatusBadge from "./LauncherStatusBadge.svelte";

  interface Props {
    controller: FloatingLauncherController;
  }

  let { controller }: Props = $props();
</script>

<Card class="floating-launcher-panel flex max-h-[calc(100vh-2rem)] w-[min(23.5rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] flex-col border-border/85 bg-background/98 shadow-[0_20px_44px_-28px_rgba(15,23,42,0.42)] backdrop-blur-xl">
  <CardHeader class="gap-3 pb-3">
    <div class="floating-launcher-panel-header">
      <button
        type="button"
        class="floating-launcher-panel-heading floating-launcher-drag-handle"
        onpointerdown={controller.startDrag}
      >
        <p class="floating-launcher-eyebrow">Page switcher</p>
        <div class="floating-launcher-panel-title-row">
          <CardTitle class="min-w-0 truncate text-[1.05rem] font-semibold leading-tight">
            {controller.activeLanguage}
          </CardTitle>
          <LauncherStatusBadge status={controller.status} />
        </div>
      </button>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        class="rounded-[0.8rem] border border-border/80 bg-background"
        aria-label="Collapse launcher"
        onclick={() => {
          void controller.setExpanded(false);
        }}
      >
        <ChevronDownIcon class="size-4 rotate-180 text-muted-foreground" />
      </Button>
    </div>

    <CardDescription class="text-[0.76rem] leading-[1.45] text-muted-foreground">
      Choose any common target language, or open the dashboard for full diagnostics.
    </CardDescription>
  </CardHeader>

  <CardContent class="floating-launcher-panel-content min-h-0 overflow-y-auto overscroll-contain grid gap-[0.85rem] pt-0 pb-1">
    <FloatingLauncherStats
      switchModeLabel={controller.switchModeLabel}
      choiceCountLabel={controller.choiceCountLabel}
      confidenceScore={controller.confidenceScore}
      capabilitySourceLabel={controller.capabilitySourceLabel}
    />

    <section class="launcher-control" aria-label="Language switcher">
      <div class="launcher-section-head">
        <label
          class="block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
          for="floating-language-select"
        >
          Switch to
        </label>
        <p class="text-[12px] leading-5 text-muted-foreground">
          Use your configured target language or switch to another common language.
        </p>
      </div>

      <PanelLanguageSelector
        id="floating-language-select"
        bind:value={controller.selectedLanguage}
        options={COMMON_LANGUAGE_OPTIONS}
        placeholder="Choose a language"
        onSelect={controller.handleTargetLanguageSelect}
      />

      {#if controller.statusDetail}
        <p class="text-[12px] leading-5 text-muted-foreground">
          {controller.statusDetail}
        </p>
      {/if}
    </section>

    <NativeSwitchControl
      nativeFirstEnabled={controller.nativeFirstEnabled}
      disabled={controller.settingsSavingKey === "native-first"}
      onToggle={controller.handleNativeFirstToggle}
    />

    <ProviderConfigPanel
      providerSettingsModel={controller.providerSettingsModel}
      settingsSavingKey={controller.settingsSavingKey}
      webllmModelLoad={controller.webllmModelLoad}
      wasmNmtModelLoad={controller.wasmNmtModelLoad}
      webllmActionLoading={controller.webllmActionLoading}
      wasmNmtActionLoading={controller.wasmNmtActionLoading}
      onProviderChange={controller.handleFallbackProviderChange}
      onConfigChange={controller.handleFallbackProviderConfigChange}
      onWebLlmModelAction={controller.handleWebLlmModelAction}
      onWasmNmtModelAction={controller.handleWasmNmtModelAction}
    />
  </CardContent>

  <CardFooter class="grid gap-[0.6rem] border-t border-border/78 bg-transparent pt-[0.9rem]">
    <div class="grid w-full gap-2">
      <Button
        class="h-10 w-full rounded-[14px] font-semibold shadow-[0_12px_20px_-16px_hsl(var(--primary)/0.9)]"
        type="button"
        onclick={controller.handleApply}
        disabled={controller.applySwitchDisabled}
      >
        {controller.isApplying ? "Switching..." : "Apply Switch"}
      </Button>

      <Button
        variant="outline"
        class="h-10 w-full rounded-[14px] border-border/80 bg-transparent shadow-none"
        type="button"
        onclick={controller.handleOpenDashboard}
        disabled={controller.isOpeningDashboard}
      >
        {controller.isOpeningDashboard ? "Opening..." : "Open Dashboard"}
      </Button>
    </div>

    <p class="floating-launcher-hint">
      Full evidence and failure detail stay in the dashboard.
    </p>
  </CardFooter>
</Card>

<style>
  :global(.floating-launcher-panel) {
    transform-origin: top right;
    overflow: hidden;
    animation: launcher-panel-in 180ms cubic-bezier(0.22, 1, 0.36, 1);
    background: linear-gradient(180deg, hsl(var(--background)), hsl(var(--background) / 0.985));
  }

  .floating-launcher-eyebrow {
    margin: 0;
    font-size: 0.58rem;
    font-weight: 700;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: hsl(var(--primary));
  }

  .floating-launcher-panel-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .floating-launcher-drag-handle {
    cursor: grab;
    touch-action: none;
  }

  :global(.floating-launcher-root[data-dragging="true"]) .floating-launcher-drag-handle {
    cursor: grabbing;
  }

  .floating-launcher-panel-heading {
    display: grid;
    gap: 0.3rem;
    min-width: 0;
    border: 0;
    padding: 0;
    background: transparent;
    text-align: left;
  }

  .floating-launcher-panel-title-row {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    min-width: 0;
  }

  .launcher-section-head {
    display: grid;
    gap: 0.2rem;
  }

  .launcher-control {
    display: grid;
    gap: 0.65rem;
    padding: 0.9rem;
    border: 1px solid hsl(var(--border) / 0.8);
    border-radius: 0.95rem;
    background: hsl(var(--background) / 0.84);
  }

  .floating-launcher-hint {
    margin: 0;
    font-size: 0.72rem;
    line-height: 1.45;
    color: hsl(var(--muted-foreground));
  }

  @keyframes launcher-panel-in {
    from {
      opacity: 0;
      transform: translateY(-10px) scale(0.98);
    }

    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @media (max-width: 420px) {
    .floating-launcher-panel-title-row {
      flex-wrap: wrap;
      align-items: flex-start;
    }
  }
</style>
