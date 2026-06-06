<script lang="ts">
  import { onMount } from "svelte";
  import SettingsIcon from "@lucide/svelte/icons/settings";
  import type { LanguageResolvePayload } from "~/lib/platform/messaging/protocol";
  import type { SiteLanguageCapability } from "~/lib/domains/language/types";
  import { requestLanguageResolve, requestOpenDashboard } from "~/lib/platform/messaging/rpc";
  import { getSettings } from "~/lib/domains/settings/store";
  import PopupLanguageLauncher from "./ui/PopupLanguageLauncher.svelte";

  function createEmptyCapability(): SiteLanguageCapability {
    return {
      supportedLanguages: [],
      confidence: 0,
      switchMode: "unknown",
    };
  }

  function createEmptyResolvePayload(): LanguageResolvePayload {
    return {
      capability: createEmptyCapability(),
      entries: [],
    };
  }

  let resolvePayload = $state<LanguageResolvePayload>(createEmptyResolvePayload());
  let defaultTargetLanguage = $state("");
  let errorMessage = $state("");
  let loading = $state(true);
  let openingSettings = $state(false);

  async function loadPopupState(): Promise<void> {
    loading = true;
    errorMessage = "";

    try {
      const [settings, payload] = await Promise.all([getSettings(), requestLanguageResolve()]);
      defaultTargetLanguage = settings.defaultTargetLanguage;
      resolvePayload = payload;
    } catch (error: unknown) {
      resolvePayload = createEmptyResolvePayload();
      errorMessage = error instanceof Error ? error.message : "Unable to read the active page.";
    } finally {
      loading = false;
    }
  }

  async function openSettings(): Promise<void> {
    if (openingSettings) {
      return;
    }

    openingSettings = true;
    try {
      await requestOpenDashboard("settings");
      window.close();
    } catch (error: unknown) {
      errorMessage = error instanceof Error ? error.message : "Unable to open settings.";
    } finally {
      openingSettings = false;
    }
  }

  onMount(() => {
    void loadPopupState();
  });
</script>

<main class="popup-shell" aria-label="VernaPath popup">
  <header class="popup-header">
    <div class="popup-brand">
      <svg
        class="popup-brand-title"
        viewBox="0 0 134 34"
        role="img"
        aria-labelledby="popup-brand-title"
      >
        <title id="popup-brand-title">VernaPath</title>
        <defs>
          <linearGradient id="popup-title-ink" x1="0" y1="7" x2="132" y2="27">
            <stop offset="0" stop-color="hsl(214 92% 53%)" />
            <stop offset="0.48" stop-color="hsl(178 82% 38%)" />
            <stop offset="1" stop-color="hsl(223 95% 56%)" />
          </linearGradient>
          <linearGradient id="popup-title-brush" x1="8" y1="28" x2="128" y2="21">
            <stop offset="0" stop-color="hsl(203 93% 50%)" stop-opacity="0" />
            <stop offset="0.24" stop-color="hsl(190 92% 47%)" stop-opacity="0.58" />
            <stop offset="0.64" stop-color="hsl(154 78% 40%)" stop-opacity="0.48" />
            <stop offset="1" stop-color="hsl(223 95% 56%)" stop-opacity="0" />
          </linearGradient>
          <filter id="popup-title-soft-glow" x="-6%" y="-28%" width="112%" height="156%">
            <feGaussianBlur in="SourceAlpha" result="blur" stdDeviation="1.1" />
            <feColorMatrix
              in="blur"
              result="glow"
              values="0 0 0 0 0.08 0 0 0 0 0.42 0 0 0 0 0.95 0 0 0 0.24 0"
            />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <text
          x="1.8"
          y="23.7"
          fill="none"
          filter="url(#popup-title-soft-glow)"
          font-family="Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          font-size="19"
          font-weight="860"
          stroke="hsl(214 92% 53% / 0.18)"
          stroke-linejoin="round"
          stroke-width="2.4"
        >VernaPath</text>
        <text
          x="1.8"
          y="23.7"
          fill="url(#popup-title-ink)"
          font-family="Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          font-size="19"
          font-weight="860"
        >VernaPath</text>
        <path
          d="M6 27.2c17.3-4.2 34.4-4.2 51.2 0 20.3 5.1 43.3 4.2 68.4-2.7"
          fill="none"
          stroke="url(#popup-title-brush)"
          stroke-linecap="round"
          stroke-width="2.4"
        />
        <path
          d="M43.2 8.1c7.7-2.7 16-2.4 24.7 0.9"
          fill="none"
          opacity="0.5"
          stroke="hsl(154 78% 40% / 0.58)"
          stroke-linecap="round"
          stroke-width="1.7"
        />
      </svg>
    </div>

    <div class="popup-header-actions" aria-label="Popup actions">
      <button
        type="button"
        class="popup-icon-button"
        aria-label="Open settings"
        title="Open settings"
        disabled={openingSettings}
        onclick={() => {
          void openSettings();
        }}
      >
        <SettingsIcon class="size-4" aria-hidden="true" />
      </button>
    </div>
  </header>

  <section class="popup-translation-section" aria-busy={loading}>
    <PopupLanguageLauncher
      capability={resolvePayload.capability}
      entries={resolvePayload.entries}
      {defaultTargetLanguage}
      isInitializing={loading}
    />

    {#if errorMessage}
      <p class="popup-error">{errorMessage}</p>
    {/if}
  </section>

</main>

<style>
  :global(html),
  :global(body),
  :global(#app) {
    width: 360px;
    min-width: 360px;
    min-height: 0;
    overflow: hidden;
    background: hsl(var(--panel));
  }

  .popup-shell {
    display: grid;
    gap: 0.62rem;
    width: 360px;
    padding: 0.78rem;
    background: hsl(var(--panel));
    color: hsl(var(--foreground));
  }

  .popup-header,
  .popup-brand,
  .popup-header-actions {
    display: flex;
    align-items: center;
  }

  .popup-header {
    justify-content: space-between;
    gap: 0.75rem;
    min-width: 0;
  }

  .popup-brand {
    min-width: 0;
  }

  .popup-brand-title {
    display: block;
    width: 8.4rem;
    height: 2.125rem;
  }

  .popup-header-actions {
    flex: 0 0 auto;
    gap: 0.32rem;
  }

  .popup-translation-section {
    display: grid;
    gap: 0.54rem;
  }

  .popup-error {
    margin: 0;
    border: 1px solid hsl(var(--destructive) / 0.24);
    border-radius: 8px;
    padding: 0.55rem 0.65rem;
    background: hsl(var(--destructive) / 0.08);
    color: hsl(var(--destructive));
    font-size: 0.78rem;
    line-height: 1.35;
  }

  .popup-icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.95rem;
    height: 1.95rem;
    border: 1px solid hsl(var(--border) / 0.68);
    border-radius: 8px;
    background: transparent;
    color: hsl(var(--muted-foreground));
    cursor: pointer;
    transition:
      background-color 120ms ease,
      border-color 120ms ease,
      color 120ms ease;
  }

  .popup-icon-button:hover:not(:disabled) {
    border-color: hsl(var(--border));
    background: hsl(var(--muted) / 0.58);
    color: hsl(var(--foreground));
  }

  .popup-icon-button:disabled {
    cursor: progress;
    opacity: 0.62;
  }
</style>
