<script lang="ts">
  import { onMount } from "svelte";
  import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
  import {
    createFloatingLauncherController,
    type FloatingLauncherController,
  } from "./floating-launcher-controller.svelte";
  import FloatingLauncherPanel from "./FloatingLauncherPanel.svelte";
  import FloatingLauncherTrigger from "./FloatingLauncherTrigger.svelte";

  interface Props {
    capability: SiteLanguageCapability;
    entries?: ResolvedLanguageEntry[];
    defaultTargetLanguage?: string;
  }

  let { capability, entries = [], defaultTargetLanguage }: Props = $props();
  const controller: FloatingLauncherController = createFloatingLauncherController(() => ({
    capability,
    entries,
    defaultTargetLanguage,
  }));

  onMount(controller.mount);
</script>

<div
  bind:this={controller.launcherElement}
  class="floating-launcher-root pointer-events-auto relative flex flex-col items-end gap-2.5"
  data-dragging={controller.dragState ? "true" : "false"}
  style={controller.launcherInlineStyle}
>
  <FloatingLauncherTrigger
    activeLanguage={controller.activeLanguage}
    choiceCountLabel={controller.choiceCountLabel}
    isExpanded={controller.isExpanded}
    status={controller.status}
    switchModeLabel={controller.switchModeLabel}
    onDragStart={controller.startDrag}
    onToggle={controller.handleTriggerToggle}
  />

  {#if controller.isExpanded}
    <FloatingLauncherPanel {controller} />
  {/if}
</div>

<style>
  .floating-launcher-root {
    align-self: flex-end;
  }

  .floating-launcher-root[data-dragging="true"] {
    user-select: none;
  }
</style>
